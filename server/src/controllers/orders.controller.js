const { Prisma } = require('@prisma/client');
const prisma = require('../config/db');
const { createOrderSchema } = require('../validators/orders.validators');
const { sendEmail, getOrderPlacedEmail } = require('../utils/email');

/**
 * Pure function: compute line total from price and quantity using Prisma.Decimal.
 * Avoids JavaScript floating-point inaccuracies.
 * Returns a string with exactly two decimal places (e.g. "599.97").
 *
 * @param {string|Prisma.Decimal|number} price
 * @param {number} quantity
 * @returns {string}
 */
function computeLineTotal(price, quantity) {
  const lineTotal = new Prisma.Decimal(price).mul(quantity);
  return lineTotal.toFixed(2);
}

/**
 * Pure function: compute order total from an array of { price, quantity }.
 * Uses Prisma.Decimal to avoid floating-point errors.
 * @param {{ price: string|Decimal, quantity: number }[]} items
 * @returns {Prisma.Decimal}
 */
function computeOrderTotal(items) {
  let total = new Prisma.Decimal(0);
  for (const item of items) {
    const lineTotal = new Prisma.Decimal(item.price).mul(item.quantity);
    total = total.add(lineTotal);
  }
  return total;
}

/**
 * POST /api/orders
 * Place an order. Adopter only.
 * Atomic stock decrement in one transaction (15s timeout).
 */
async function placeOrder(req, res) {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const { items, delivery_address, phone } = parsed.data;
  const userId = req.user.id;

  // Sort by product_id to prevent deadlocks
  const sortedItems = [...items].sort((a, b) => a.product_id.localeCompare(b.product_id));

  try {
    const result = await prisma.$transaction(async (tx) => {
      const pricesMap = {};

      // For each item: atomic stock decrement
      for (const item of sortedItems) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.product_id,
            is_active: true,
            stock_count: { gte: item.quantity },
          },
          data: {
            stock_count: { decrement: item.quantity },
          },
        });

        if (updated.count === 0) {
          // Read the product to determine why it failed
          const product = await tx.product.findUnique({
            where: { id: item.product_id },
            select: { id: true, name: true, is_active: true, stock_count: true },
          });

          if (!product || !product.is_active) {
            const err = new Error(`Product "${product?.name || item.product_id}" is no longer available.`);
            err.statusCode = 409;
            err.productId = item.product_id;
            throw err;
          }

          const err = new Error(`Not enough stock for "${product.name}". Only ${product.stock_count} left.`);
          err.statusCode = 409;
          err.productId = item.product_id;
          throw err;
        }

        // Read the product price inside the transaction
        const product = await tx.product.findUnique({
          where: { id: item.product_id },
          select: { price: true },
        });
        pricesMap[item.product_id] = product.price;
      }

      // Compute total using Prisma.Decimal
      const totalInput = sortedItems.map((item) => ({
        price: pricesMap[item.product_id],
        quantity: item.quantity,
      }));
      const total = computeOrderTotal(totalInput);

      // Create order + items
      const order = await tx.order.create({
        data: {
          user_id: userId,
          total,
          delivery_address,
          phone,
          items: {
            create: sortedItems.map((item) => ({
              product_id: item.product_id,
              quantity: item.quantity,
              price_at_purchase: pricesMap[item.product_id],
            })),
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: { name: true, image_url: true },
              },
            },
          },
        },
      });

      return order;
    }, { timeout: 15000 });

    // Format response
    const orderNumber = result.id.slice(-8).toUpperCase();
    const responseOrder = {
      id: result.id,
      order_number: orderNumber,
      status: result.status,
      total: Number(result.total).toFixed(2),
      delivery_address: result.delivery_address,
      phone: result.phone,
      created_at: result.created_at,
      items: result.items.map((item) => ({
        product_id: item.product_id,
        product_name: item.product.name,
        product_image_url: item.product.image_url,
        quantity: item.quantity,
        price_at_purchase: Number(item.price_at_purchase).toFixed(2),
        line_total: computeLineTotal(item.price_at_purchase, item.quantity),
      })),
    };

    // Send email AFTER commit — never fails the order
    try {
      const emailData = getOrderPlacedEmail({
        adopterName: req.user.name,
        orderNumber,
        items: responseOrder.items,
        total: responseOrder.total,
        deliveryAddress: delivery_address,
      });
      sendEmail({ to: req.user.email, ...emailData }).catch(() => {});
    } catch {
      // Email builder error — never block the order
    }

    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ order: responseOrder });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({
        error: err.message,
        product_id: err.productId || undefined,
      });
    }
    throw err;
  }
}

/**
 * GET /api/orders/mine
 * List adopter's own orders, newest first, max 100.
 */
async function getMyOrders(req, res) {
  const orders = await prisma.order.findMany({
    where: { user_id: req.user.id },
    orderBy: { created_at: 'desc' },
    take: 100,
    include: {
      items: {
        include: {
          product: {
            select: { name: true, image_url: true },
          },
        },
      },
    },
  });

  const formatted = orders.map((order) => ({
    id: order.id,
    order_number: order.id.slice(-8).toUpperCase(),
    status: order.status,
    total: Number(order.total).toFixed(2),
    delivery_address: order.delivery_address,
    phone: order.phone,
    created_at: order.created_at,
    items: order.items.map((item) => ({
      product_id: item.product_id,
      product_name: item.product.name,
      product_image_url: item.product.image_url,
      quantity: item.quantity,
      price_at_purchase: Number(item.price_at_purchase).toFixed(2),
      line_total: (Number(item.price_at_purchase) * item.quantity).toFixed(2),
    })),
  }));

  res.set('Cache-Control', 'no-store');
  return res.json({ orders: formatted });
}

module.exports = { placeOrder, getMyOrders, computeOrderTotal, computeLineTotal };
