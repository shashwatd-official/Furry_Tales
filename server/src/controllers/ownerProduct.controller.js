const crypto = require('crypto');
const prisma = require('../config/db');
const { fromBuffer } = require('file-type');
const { processImage, ImageError } = require('../utils/imageProcessing');
const { uploadPublicImage, deletePublicImage, extractStoragePath } = require('../utils/storage');
const {
  ownerCreateProductSchema,
  ownerEditProductSchema,
  ownerListProductsQuerySchema,
  productIdParamSchema,
} = require('../validators/products.validators');
const { formatProduct } = require('./products.controller');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// ── List owner's products ───────────────────────────────────────────────────
async function listOwnerProducts(req, res) {
  const parsed = ownerListProductsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const { category, q, active } = parsed.data;
  const where = {};

  if (active === 'true') where.is_active = true;
  else if (active === 'false') where.is_active = false;
  // 'all' — no filter

  if (category) where.category = category;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take: 500,
  });

  res.set('Cache-Control', 'no-store');
  return res.json({ products: products.map(formatProduct) });
}

// ── Create product ──────────────────────────────────────────────────────────
async function createOwnerProduct(req, res) {
  const parsed = ownerCreateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const { name, category, description, price, stock_count } = parsed.data;

  const product = await prisma.product.create({
    data: {
      name,
      category,
      description,
      price,
      stock_count,
    },
  });

  return res.status(201).json({ product: formatProduct(product) });
}

// ── Update product ──────────────────────────────────────────────────────────
async function updateOwnerProduct(req, res) {
  const paramParsed = productIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  const parsed = ownerEditProductSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => e.message).join('; ');
    return res.status(400).json({ error: msg });
  }

  const existing = await prisma.product.findUnique({
    where: { id: paramParsed.data.id },
  });
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const product = await prisma.product.update({
    where: { id: paramParsed.data.id },
    data: parsed.data,
  });

  return res.json({ product: formatProduct(product) });
}

// ── Archive (soft-delete) product ───────────────────────────────────────────
async function archiveOwnerProduct(req, res) {
  const paramParsed = productIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  const existing = await prisma.product.findUnique({
    where: { id: paramParsed.data.id },
  });
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  await prisma.product.update({
    where: { id: paramParsed.data.id },
    data: { is_active: false },
  });

  return res.json({ message: 'Product archived.', id: paramParsed.data.id });
}

// ── Upload product image ────────────────────────────────────────────────────
async function uploadOwnerProductImage(req, res) {
  const paramParsed = productIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  const existing = await prisma.product.findUnique({
    where: { id: paramParsed.data.id },
  });
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided. Upload a file in the "image" field.' });
  }

  // Detect real file type from buffer contents
  const detected = await fromBuffer(req.file.buffer);
  if (!detected || !ALLOWED_MIME_TYPES.includes(detected.mime)) {
    return res.status(400).json({ error: 'Only JPG, PNG, or WebP images are allowed.' });
  }

  // Re-encode to WebP
  let webpBuffer;
  try {
    webpBuffer = await processImage(req.file.buffer);
  } catch (err) {
    if (err instanceof ImageError) {
      return res.status(400).json({ error: "We couldn't read that image. Please upload a valid JPG, PNG or WebP photo." });
    }
    console.error('uploadOwnerProductImage: re-encode failed:', err.message);
    return res.status(500).json({ error: 'Failed to process the image. Please try again.' });
  }

  // Upload to storage
  const filename = `${crypto.randomUUID()}.webp`;
  const storagePath = `products/${paramParsed.data.id}/${filename}`;
  const publicUrl = await uploadPublicImage(webpBuffer, storagePath);

  // Delete old image if any
  if (existing.image_url) {
    const oldPath = extractStoragePath(existing.image_url);
    if (oldPath) {
      await deletePublicImage(oldPath);
    }
  }

  // Update product record
  const product = await prisma.product.update({
    where: { id: paramParsed.data.id },
    data: { image_url: publicUrl },
  });

  return res.json({ product: formatProduct(product) });
}

module.exports = {
  listOwnerProducts,
  createOwnerProduct,
  updateOwnerProduct,
  archiveOwnerProduct,
  uploadOwnerProductImage,
};
