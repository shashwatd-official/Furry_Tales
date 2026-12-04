const prisma = require('../config/db');
const { computeLineTotal } = require('./orders.controller');
const {
  ownerListOrdersQuerySchema,
  ownerUpdateOrderStatusSchema,
  orderIdParamSchema,
} = require('../validators/orders.validators');

// Valid status transitions
const ALLOWED_TRANSITIONS = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
};

/**
 * GET /api/owner/orders
 * Owner only. List all orders with optional status filter.
 * Newest first, max 200. Includes customer name, items with product details.
 * Returns { orders, counts }.
 */
async function listOwnerOrders(req, res) {
  const parsed = ownerListOrdersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const { status } = parsed.data;
  const where = status !== 'all' ? { status } : {};

  const [orders, placedCount, confirmedCount, completedCount, cancelledCount] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 200,
      include: {
        user: {
          select: { name: true }, // Never return password_hash or email
        },
        items: {
          include: {
            product: {
              select: { name: true, image_url: true, category: true },
            },
          },
        },
      },
    }),
    prisma.order.count({ where: { status: 'placed' } }),
    prisma.order.count({ where: { status: 'confirmed' } }),
    prisma.order.count({ where: { status: 'completed' } }),
    prisma.order.count({ where: { status: 'cancelled' } }),
  ]);

  const formatted = orders.map((order) => ({
    id: order.id,
    order_number: order.id.slice(-8).toUpperCase(),
    status: order.status,
    total: Number(order.total).toFixed(2),
    customer_name: order.user.name,
    delivery_address: order.delivery_address,
    phone: order.phone,
    created_at: order.created_at,
    items: order.items.map((item) => ({
      product_id: item.product_id,
      product_name: item.product.name,
      product_image_url: item.product.image_url,
      product_category: item.product.category,
      quantity: item.quantity,
      price_at_purchase: Number(item.price_at_purchase).toFixed(2),
      line_total: computeLineTotal(item.price_at_purchase, item.quantity),
    })),
  }));

  const counts = {
    placed: placedCount,
    confirmed: confirmedCount,
    completed: completedCount,
    cancelled: cancelledCount,
  };

  res.set('Cache-Control', 'no-store');
  return res.json({ orders: formatted, counts });
}

/**
 * PATCH /api/owner/orders/:id/status
 * Owner only. Update order status with allowed transitions.
 * If cancelling a confirmed/placed order: increment stock back.
 */
async function updateOwnerOrderStatus(req, res) {
  const paramParsed = orderIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const bodyParsed = ownerUpdateOrderStatusSchema.safeParse(req.body);
  if (!bodyParsed.success) {
    const msg = bodyParsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const orderId = paramParsed.data.id;
  const newStatus = bodyParsed.data.status;

  // Determine which previous statuses allow this transition
  const allowedPrevious = [];
  for (const [from, toList] of Object.entries(ALLOWED_TRANSITIONS)) {
    if (toList.includes(newStatus)) {
      allowedPrevious.push(from);
    }
  }

  if (allowedPrevious.length === 0) {
    return res.status(400).json({ error: `Cannot transition to "${newStatus}".` });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Conditional update — single atomic check
      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          status: { in: allowedPrevious },
        },
        data: { status: newStatus },
      });

      if (updated.count === 0) {
        // Follow-up read to determine error
        const existing = await tx.order.findUnique({
          where: { id: orderId },
          select: { id: true, status: true },
        });
        if (!existing) {
          const err = new Error('Order not found.');
          err.statusCode = 404;
          throw err;
        }
        const err = new Error(`Cannot change order from "${existing.status}" to "${newStatus}".`);
        err.statusCode = 409;
        throw err;
      }

      // If cancelling: restore stock
      if (newStatus === 'cancelled' && updated.count === 1) {
        const orderItems = await tx.orderItem.findMany({
          where: { order_id: orderId },
          select: { product_id: true, quantity: true },
        });

        // Sort by product_id to prevent deadlocks
        const sorted = [...orderItems].sort((a, b) => a.product_id.localeCompare(b.product_id));

        for (const item of sorted) {
          await tx.product.update({
            where: { id: item.product_id },
            data: { stock_count: { increment: item.quantity } },
          });
        }
      }

      return { ok: true, status: newStatus };
    }, { timeout: 15000 });

    return res.json(result);
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: err.message });
    }
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    throw err;
  }
}

module.exports = { listOwnerOrders, updateOwnerOrderStatus };
