const { z } = require('zod');

// ── POST /api/orders body ───────────────────────────────────────────────────
const orderItemSchema = z.object({
  product_id: z.string().uuid('Each item must have a valid product ID.'),
  quantity: z.number()
    .int('Quantity must be a whole number.')
    .min(1, 'Quantity must be at least 1.')
    .max(20, 'Quantity must be at most 20.'),
});

const createOrderSchema = z.object({
  items: z
    .array(orderItemSchema)
    .min(1, 'Order must contain at least one item.')
    .max(20, 'Order can contain at most 20 distinct products.')
    .refine((items) => {
      const ids = items.map((i) => i.product_id);
      return new Set(ids).size === ids.length;
    }, 'Duplicate product IDs are not allowed in one order.'),
  delivery_address: z.string({ required_error: 'Delivery address is required.' })
    .trim()
    .min(10, 'Delivery address must be at least 10 characters.')
    .max(300, 'Delivery address must be at most 300 characters.'),
  phone: z.string({ required_error: 'Phone number is required.' })
    .trim()
    .min(7, 'Please enter a valid phone number.'),
}).strict();

// ── Owner: list orders query ────────────────────────────────────────────────
const ownerListOrdersQuerySchema = z.object({
  status: z.enum(['placed', 'confirmed', 'completed', 'cancelled', 'all'])
    .optional()
    .default('all'),
}).strict();

// ── Owner: update order status body ─────────────────────────────────────────
const ownerUpdateOrderStatusSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'cancelled'], {
    errorMap: () => ({ message: 'Status must be one of: confirmed, completed, cancelled.' }),
  }),
}).strict();

// ── Shared: order :id param ─────────────────────────────────────────────────
const orderIdParamSchema = z.object({
  id: z.string().uuid('Invalid order ID.'),
}).strict();

module.exports = {
  createOrderSchema,
  ownerListOrdersQuerySchema,
  ownerUpdateOrderStatusSchema,
  orderIdParamSchema,
};
