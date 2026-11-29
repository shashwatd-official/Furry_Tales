const prisma = require('../config/db');
const { publicListProductsQuerySchema, productIdParamSchema } = require('../validators/products.validators');

/**
 * Format a product's price for JSON response.
 * Uses Number().toFixed(2) on Prisma Decimal.
 */
function formatProduct(p) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    price: Number(p.price).toFixed(2),
    stock_count: p.stock_count,
    image_url: p.image_url,
    is_active: p.is_active,
    created_at: p.created_at,
  };
}

/**
 * GET /api/products
 * Public (any authenticated user) — list active products.
 * Optional filters: category, q (search name/description).
 */
async function listProducts(req, res) {
  const parsed = publicListProductsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const { category, q } = parsed.data;

  const where = { is_active: true };

  if (category) {
    where.category = category;
  }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take: 200,
  });

  res.set('Cache-Control', 'no-store');
  return res.json({ products: products.map(formatProduct) });
}

module.exports = { listProducts, formatProduct };
