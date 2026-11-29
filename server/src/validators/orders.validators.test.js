const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  createOrderSchema,
  ownerListOrdersQuerySchema,
  ownerUpdateOrderStatusSchema,
  orderIdParamSchema,
} = require('./orders.validators');

// ── createOrderSchema ───────────────────────────────────────────────────────
describe('createOrderSchema', () => {
  const validItem = { product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 };
  const valid = {
    items: [validItem],
    delivery_address: '12 Elm Street, Mumbai 400001',
    phone: '+91 98765 43210',
  };

  it('accepts valid order', () => {
    const r = createOrderSchema.safeParse(valid);
    assert.ok(r.success, JSON.stringify(r.error?.errors));
  });

  it('rejects empty items array', () => {
    const r = createOrderSchema.safeParse({ ...valid, items: [] });
    assert.ok(!r.success);
  });

  it('rejects more than 20 items', () => {
    const items = Array.from({ length: 21 }, (_, i) => ({
      product_id: `550e8400-e29b-41d4-a716-${String(i).padStart(12, '0')}`,
      quantity: 1,
    }));
    const r = createOrderSchema.safeParse({ ...valid, items });
    assert.ok(!r.success);
  });

  it('rejects duplicate product_ids', () => {
    const r = createOrderSchema.safeParse({
      ...valid,
      items: [validItem, { ...validItem, quantity: 3 }],
    });
    assert.ok(!r.success);
  });

  it('rejects quantity 0', () => {
    const r = createOrderSchema.safeParse({
      ...valid,
      items: [{ ...validItem, quantity: 0 }],
    });
    assert.ok(!r.success);
  });

  it('rejects quantity > 20', () => {
    const r = createOrderSchema.safeParse({
      ...valid,
      items: [{ ...validItem, quantity: 21 }],
    });
    assert.ok(!r.success);
  });

  it('rejects short delivery_address', () => {
    const r = createOrderSchema.safeParse({ ...valid, delivery_address: 'Short' });
    assert.ok(!r.success);
  });

  it('rejects short phone', () => {
    const r = createOrderSchema.safeParse({ ...valid, phone: '123' });
    assert.ok(!r.success);
  });

  it('rejects extra keys (strict)', () => {
    const r = createOrderSchema.safeParse({ ...valid, total: '100.00' });
    assert.ok(!r.success);
  });

  it('rejects user_id in body (strict)', () => {
    const r = createOrderSchema.safeParse({ ...valid, user_id: 'abc' });
    assert.ok(!r.success);
  });
});

// ── ownerListOrdersQuerySchema ──────────────────────────────────────────────
describe('ownerListOrdersQuerySchema', () => {
  it('defaults to all', () => {
    const r = ownerListOrdersQuerySchema.safeParse({});
    assert.ok(r.success);
    assert.equal(r.data.status, 'all');
  });

  it('accepts placed', () => {
    const r = ownerListOrdersQuerySchema.safeParse({ status: 'placed' });
    assert.ok(r.success);
  });

  it('rejects invalid status', () => {
    const r = ownerListOrdersQuerySchema.safeParse({ status: 'shipped' });
    assert.ok(!r.success);
  });
});

// ── ownerUpdateOrderStatusSchema ────────────────────────────────────────────
describe('ownerUpdateOrderStatusSchema', () => {
  it('accepts confirmed', () => {
    const r = ownerUpdateOrderStatusSchema.safeParse({ status: 'confirmed' });
    assert.ok(r.success);
  });

  it('accepts cancelled', () => {
    const r = ownerUpdateOrderStatusSchema.safeParse({ status: 'cancelled' });
    assert.ok(r.success);
  });

  it('rejects placed (cannot go back)', () => {
    const r = ownerUpdateOrderStatusSchema.safeParse({ status: 'placed' });
    assert.ok(!r.success);
  });

  it('rejects extra keys (strict)', () => {
    const r = ownerUpdateOrderStatusSchema.safeParse({ status: 'confirmed', note: 'hi' });
    assert.ok(!r.success);
  });
});

// ── orderIdParamSchema ──────────────────────────────────────────────────────
describe('orderIdParamSchema', () => {
  it('accepts valid UUID', () => {
    const r = orderIdParamSchema.safeParse({ id: '550e8400-e29b-41d4-a716-446655440000' });
    assert.ok(r.success);
  });

  it('rejects non-UUID', () => {
    const r = orderIdParamSchema.safeParse({ id: 'abc123' });
    assert.ok(!r.success);
  });
});
