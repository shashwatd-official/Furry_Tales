const { z } = require('zod');

// ── Product categories ──────────────────────────────────────────────────────
const PRODUCT_CATEGORIES = [
  'dog_food', 'cat_food', 'treats', 'toys',
  'accessories', 'grooming', 'health', 'other',
];

const CATEGORY_LABELS = {
  dog_food: 'Dog Food',
  cat_food: 'Cat Food',
  treats: 'Treats',
  toys: 'Toys',
  accessories: 'Accessories',
  grooming: 'Grooming',
  health: 'Health',
  other: 'Other',
};

// ── Price: string matching ^\d{1,5}(\.\d{1,2})?$, range 0.01–99999.99 ──────
const priceSchema = z
  .string({ required_error: 'Price is required.' })
  .trim()
  .regex(/^\d{1,5}(\.\d{1,2})?$/, 'Price must be a number like 99.99 (up to 5 digits, 2 decimals).')
  .refine((v) => {
    const n = parseFloat(v);
    return n >= 0.01 && n <= 99999.99;
  }, 'Price must be between 0.01 and 99999.99.');

// ── Owner: create product ───────────────────────────────────────────────────
const ownerCreateProductSchema = z.object({
  name: z.string({ required_error: 'Product name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(150, 'Name must be at most 150 characters.'),
  category: z.enum(PRODUCT_CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${PRODUCT_CATEGORIES.join(', ')}` }),
  }),
  description: z.string({ required_error: 'Description is required.' })
    .trim()
    .min(5, 'Description must be at least 5 characters.')
    .max(2000, 'Description must be at most 2000 characters.'),
  price: priceSchema,
  stock_count: z.number({ required_error: 'Stock count is required.' })
    .int('Stock count must be a whole number.')
    .min(0, 'Stock count cannot be negative.')
    .max(99999, 'Stock count must be at most 99999.'),
}).strict();

// ── Owner: edit product ─────────────────────────────────────────────────────
const ownerEditProductSchema = z.object({
  name: z.string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(150, 'Name must be at most 150 characters.')
    .optional(),
  category: z.enum(PRODUCT_CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${PRODUCT_CATEGORIES.join(', ')}` }),
  }).optional(),
  description: z.string()
    .trim()
    .min(5, 'Description must be at least 5 characters.')
    .max(2000, 'Description must be at most 2000 characters.')
    .optional(),
  price: priceSchema.optional(),
  stock_count: z.number()
    .int('Stock count must be a whole number.')
    .min(0, 'Stock count cannot be negative.')
    .max(99999, 'Stock count must be at most 99999.')
    .optional(),
  is_active: z.boolean().optional(),
}).strict().refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided.',
});

// ── Owner: list products query params ───────────────────────────────────────
const ownerListProductsQuerySchema = z.object({
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  q: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false', 'all']).optional().default('all'),
}).strict();

// ── Public: list products query params ──────────────────────────────────────
const publicListProductsQuerySchema = z.object({
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  q: z.string().trim().max(100).optional(),
}).strict();

// ── Shared: product :id param ───────────────────────────────────────────────
const productIdParamSchema = z.object({
  id: z.string().uuid('Invalid product ID.'),
}).strict();

module.exports = {
  PRODUCT_CATEGORIES,
  CATEGORY_LABELS,
  ownerCreateProductSchema,
  ownerEditProductSchema,
  ownerListProductsQuerySchema,
  publicListProductsQuerySchema,
  productIdParamSchema,
};
