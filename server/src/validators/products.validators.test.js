const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  PRODUCT_CATEGORIES,
  CATEGORY_LABELS,
  ownerCreateProductSchema,
  ownerEditProductSchema,
  ownerListProductsQuerySchema,
  publicListProductsQuerySchema,
  productIdParamSchema,
} = require('./products.validators');

// ── PRODUCT_CATEGORIES ──────────────────────────────────────────────────────
describe('PRODUCT_CATEGORIES', () => {
  it('has exactly 8 categories', () => {
    assert.equal(PRODUCT_CATEGORIES.length, 8);
  });
  it('has matching labels', () => {
    for (const cat of PRODUCT_CATEGORIES) {
      assert.ok(CATEGORY_LABELS[cat], `Missing label for ${cat}`);
    }
  });
});

// ── ownerCreateProductSchema ────────────────────────────────────────────────
describe('ownerCreateProductSchema', () => {
  const valid = {
    name: 'Premium Dog Food',
    category: 'dog_food',
    description: 'High quality dog food with real chicken.',
    price: '499.99',
    stock_count: 50,
  };

  it('accepts valid product', () => {
    const r = ownerCreateProductSchema.safeParse(valid);
    assert.ok(r.success, JSON.stringify(r.error?.errors));
  });

  it('rejects missing name', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, name: undefined });
    assert.ok(!r.success);
  });

  it('rejects invalid category', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, category: 'electronics' });
    assert.ok(!r.success);
  });

  it('rejects price without proper format', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, price: '123456.00' });
    assert.ok(!r.success);
  });

  it('rejects price below 0.01', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, price: '0.00' });
    assert.ok(!r.success);
  });

  it('accepts price at boundary 99999.99', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, price: '99999.99' });
    assert.ok(r.success);
  });

  it('rejects negative stock_count', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, stock_count: -1 });
    assert.ok(!r.success);
  });

  it('rejects non-integer stock_count', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, stock_count: 1.5 });
    assert.ok(!r.success);
  });

  it('rejects extra unknown keys (strict)', () => {
    const r = ownerCreateProductSchema.safeParse({ ...valid, is_active: true });
    assert.ok(!r.success);
  });
});

// ── ownerEditProductSchema ──────────────────────────────────────────────────
describe('ownerEditProductSchema', () => {
  it('accepts partial update', () => {
    const r = ownerEditProductSchema.safeParse({ name: 'New Name' });
    assert.ok(r.success);
  });

  it('accepts is_active', () => {
    const r = ownerEditProductSchema.safeParse({ is_active: true });
    assert.ok(r.success);
  });

  it('rejects empty object', () => {
    const r = ownerEditProductSchema.safeParse({});
    assert.ok(!r.success);
  });

  it('rejects unknown keys (strict)', () => {
    const r = ownerEditProductSchema.safeParse({ name: 'Test', user_id: 'abc' });
    assert.ok(!r.success);
  });
});

// ── publicListProductsQuerySchema ───────────────────────────────────────────
describe('publicListProductsQuerySchema', () => {
  it('accepts empty query', () => {
    const r = publicListProductsQuerySchema.safeParse({});
    assert.ok(r.success);
  });

  it('accepts valid category', () => {
    const r = publicListProductsQuerySchema.safeParse({ category: 'treats' });
    assert.ok(r.success);
  });

  it('rejects invalid category', () => {
    const r = publicListProductsQuerySchema.safeParse({ category: 'weapons' });
    assert.ok(!r.success);
  });
});

// ── productIdParamSchema ────────────────────────────────────────────────────
describe('productIdParamSchema', () => {
  it('accepts valid UUID', () => {
    const r = productIdParamSchema.safeParse({ id: '550e8400-e29b-41d4-a716-446655440000' });
    assert.ok(r.success);
  });

  it('rejects non-UUID', () => {
    const r = productIdParamSchema.safeParse({ id: 'not-a-uuid' });
    assert.ok(!r.success);
  });
});
