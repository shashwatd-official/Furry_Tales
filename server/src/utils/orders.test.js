const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { Prisma } = require('@prisma/client');
const { computeOrderTotal } = require('../controllers/orders.controller');
const { getOrderPlacedEmail, escapeHtml } = require('./email');

// ── computeOrderTotal ───────────────────────────────────────────────────────
describe('computeOrderTotal', () => {
  it('computes total for single item', () => {
    const result = computeOrderTotal([{ price: '99.99', quantity: 2 }]);
    assert.ok(result instanceof Prisma.Decimal);
    assert.equal(result.toString(), '199.98');
  });

  it('computes total for multiple items', () => {
    const result = computeOrderTotal([
      { price: '10.00', quantity: 3 },
      { price: '25.50', quantity: 1 },
    ]);
    assert.equal(result.toString(), '55.5');
  });

  it('handles zero items', () => {
    const result = computeOrderTotal([]);
    assert.equal(result.toString(), '0');
  });

  it('avoids floating-point errors', () => {
    // 0.1 + 0.2 should be exactly 0.3
    const result = computeOrderTotal([
      { price: '0.10', quantity: 1 },
      { price: '0.20', quantity: 1 },
    ]);
    assert.equal(result.toString(), '0.3');
  });

  it('handles large totals correctly', () => {
    const result = computeOrderTotal([{ price: '99999.99', quantity: 20 }]);
    assert.equal(result.toString(), '1999999.8');
  });
});

// ── getOrderPlacedEmail ─────────────────────────────────────────────────────
describe('getOrderPlacedEmail', () => {
  const validInput = {
    adopterName: 'Jane Smith',
    orderNumber: 'ABC12345',
    items: [
      { product_name: 'Dog Food', quantity: 2, line_total: '199.98' },
      { product_name: 'Cat Treats', quantity: 1, line_total: '49.99' },
    ],
    total: '249.97',
    deliveryAddress: '12 Elm Street, Mumbai 400001',
  };

  it('returns subject, text and html', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.subject);
    assert.ok(result.text);
    assert.ok(result.html);
  });

  it('subject includes order number', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.subject.includes('ABC12345'));
  });

  it('text includes all item names', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.text.includes('Dog Food'));
    assert.ok(result.text.includes('Cat Treats'));
  });

  it('text includes total', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.text.includes('249.97'));
  });

  it('text includes delivery address', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.text.includes('12 Elm Street'));
  });

  it('text states pay on delivery', () => {
    const result = getOrderPlacedEmail(validInput);
    assert.ok(result.text.includes('Pay on delivery'));
    assert.ok(result.text.includes('no online payment'));
  });

  it('html escapes XSS in adopter name', () => {
    const result = getOrderPlacedEmail({
      ...validInput,
      adopterName: '<script>alert("xss")</script>',
    });
    assert.ok(!result.html.includes('<script>'));
    assert.ok(result.html.includes('&lt;script&gt;'));
  });

  it('html escapes XSS in delivery address', () => {
    const result = getOrderPlacedEmail({
      ...validInput,
      deliveryAddress: '<img onerror=alert(1)>',
    });
    assert.ok(!result.html.includes('<img'));
  });
});
