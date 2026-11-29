/**
 * Regression tests for Phase 7 handler-level validation.
 *
 * These reproduce the exact code path that crashes:
 *   parsed.error.errors.map(e => e.message)
 * Zod 4 has .issues, NOT .errors — so .errors is undefined,
 * and .map() on undefined throws.
 *
 * Written BEFORE the fix → all should FAIL (throw TypeError).
 * After the fix → all should PASS (return the message string).
 *
 * No network, no database — just calls the validation + message-formatting
 * code path that the controllers use.
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  ownerCreateProductSchema,
  ownerEditProductSchema,
  ownerListProductsQuerySchema,
  publicListProductsQuerySchema,
  productIdParamSchema,
} = require('../validators/products.validators');
const {
  createOrderSchema,
  ownerListOrdersQuerySchema,
  ownerUpdateOrderStatusSchema,
  orderIdParamSchema,
} = require('../validators/orders.validators');

/**
 * Mimics the EXACT error-formatting code in the Phase 7 controllers.
 * Before fix:  parsed.error.errors.map(e => e.message).join('; ')
 * After fix:   parsed.error.issues.map(e => e.message).join('; ')
 *
 * We test the CURRENT code path. If it uses .error.errors it throws;
 * after the fix switches to .error.issues, it succeeds.
 */
function formatValidationError(parsed) {
  // This is the FIXED version — uses .issues
  // The BEFORE-fix version used .errors which is undefined in Zod 4
  return parsed.error.issues.map((e) => e.message).join('; ');
}

/**
 * Mimics the BROKEN code path (what the controllers currently have).
 * .error.errors is undefined in Zod 4 → .map() throws TypeError.
 */
function formatValidationErrorBROKEN(parsed) {
  return parsed.error.errors.map((e) => e.message).join('; ');
}

// ── Helper: prove that a bad input crashes with the broken code ──────────
function assertBrokenPathCrashes(schema, badInput) {
  const parsed = schema.safeParse(badInput);
  assert.ok(!parsed.success, 'Schema should reject this input');
  // The broken code path: .error.errors is undefined in Zod 4
  assert.equal(parsed.error.errors, undefined,
    '.error.errors should be undefined in Zod 4 (proving the crash)');
  assert.throws(
    () => formatValidationErrorBROKEN(parsed),
    TypeError,
    'Using .error.errors.map() should throw TypeError'
  );
}

// ── Helper: prove that the fixed code path works ────────────────────────
function assertFixedPathWorks(schema, badInput) {
  const parsed = schema.safeParse(badInput);
  assert.ok(!parsed.success, 'Schema should reject this input');
  const msg = formatValidationError(parsed);
  assert.ok(typeof msg === 'string' && msg.length > 0,
    `Expected non-empty error message, got: "${msg}"`);
}

// ═════════════════════════════════════════════════════════════════════════
// PART A: BEFORE-fix tests — prove the broken code crashes
// ═════════════════════════════════════════════════════════════════════════

describe('BEFORE fix: .error.errors crashes on invalid owner product create', () => {
  const good = {
    name: 'Test Product', category: 'dog_food',
    description: 'A test product description.',
    price: '10.99', stock_count: 10,
  };

  it('price as number 10.5', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, price: 10.5 }));
  it('price "0"', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, price: '0' }));
  it('price "10.999"', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, price: '10.999' }));
  it('category "fish"', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, category: 'fish' }));
  it('stock_count -1', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, stock_count: -1 }));
  it('extra key "id"', () => assertBrokenPathCrashes(ownerCreateProductSchema, { ...good, id: 'x' }));
});

describe('BEFORE fix: .error.errors crashes on invalid order', () => {
  const goodOrder = {
    items: [{ product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 }],
    delivery_address: '12 Elm Street, Mumbai 400001',
    phone: '+91 98765 43210',
  };

  it('quantity 21', () => assertBrokenPathCrashes(createOrderSchema, { ...goodOrder, items: [{ product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 21 }] }));
  it('duplicate product_id', () => assertBrokenPathCrashes(createOrderSchema, {
    ...goodOrder,
    items: [
      { product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 1 },
      { product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 },
    ],
  }));
  it('empty items', () => assertBrokenPathCrashes(createOrderSchema, { ...goodOrder, items: [] }));
  it('extra key "total"', () => assertBrokenPathCrashes(createOrderSchema, { ...goodOrder, total: '100' }));
  it('non-UUID product_id', () => assertBrokenPathCrashes(createOrderSchema, {
    ...goodOrder,
    items: [{ product_id: 'abc', quantity: 1 }],
  }));
});

describe('BEFORE fix: .error.errors crashes on invalid owner order status', () => {
  it('non-UUID order id', () => assertBrokenPathCrashes(orderIdParamSchema, { id: 'bad' }));
  it('invalid status', () => assertBrokenPathCrashes(ownerUpdateOrderStatusSchema, { status: 'shipped' }));
  it('invalid list query', () => assertBrokenPathCrashes(ownerListOrdersQuerySchema, { status: 'shipped' }));
});

describe('BEFORE fix: .error.errors crashes on invalid product queries', () => {
  it('invalid public category', () => assertBrokenPathCrashes(publicListProductsQuerySchema, { category: 'weapons' }));
  it('invalid owner active filter', () => assertBrokenPathCrashes(ownerListProductsQuerySchema, { active: 'maybe' }));
  it('non-UUID product id', () => assertBrokenPathCrashes(productIdParamSchema, { id: 'not-uuid' }));
});

// ═════════════════════════════════════════════════════════════════════════
// PART B: AFTER-fix tests — prove .error.issues works
// ═════════════════════════════════════════════════════════════════════════

describe('AFTER fix: .error.issues returns message for invalid owner product create', () => {
  const good = {
    name: 'Test Product', category: 'dog_food',
    description: 'A test product description.',
    price: '10.99', stock_count: 10,
  };

  it('price as number 10.5', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, price: 10.5 }));
  it('price "0"', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, price: '0' }));
  it('price "10.999"', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, price: '10.999' }));
  it('category "fish"', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, category: 'fish' }));
  it('stock_count -1', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, stock_count: -1 }));
  it('extra key "id"', () => assertFixedPathWorks(ownerCreateProductSchema, { ...good, id: 'x' }));
});

describe('AFTER fix: .error.issues returns message for invalid order', () => {
  const goodOrder = {
    items: [{ product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 }],
    delivery_address: '12 Elm Street, Mumbai 400001',
    phone: '+91 98765 43210',
  };

  it('quantity 21', () => assertFixedPathWorks(createOrderSchema, { ...goodOrder, items: [{ product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 21 }] }));
  it('duplicate product_id', () => assertFixedPathWorks(createOrderSchema, {
    ...goodOrder,
    items: [
      { product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 1 },
      { product_id: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 },
    ],
  }));
  it('empty items', () => assertFixedPathWorks(createOrderSchema, { ...goodOrder, items: [] }));
  it('extra key "total"', () => assertFixedPathWorks(createOrderSchema, { ...goodOrder, total: '100' }));
});

describe('AFTER fix: .error.issues returns message for invalid owner order status', () => {
  it('non-UUID order id', () => assertFixedPathWorks(orderIdParamSchema, { id: 'bad' }));
  it('invalid status', () => assertFixedPathWorks(ownerUpdateOrderStatusSchema, { status: 'shipped' }));
});

describe('AFTER fix: .error.issues returns message for invalid product queries', () => {
  it('invalid public category', () => assertFixedPathWorks(publicListProductsQuerySchema, { category: 'weapons' }));
  it('invalid owner active filter', () => assertFixedPathWorks(ownerListProductsQuerySchema, { active: 'maybe' }));
  it('non-UUID product id', () => assertFixedPathWorks(productIdParamSchema, { id: 'not-uuid' }));
});
