'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { animalIdParamSchema } = require('./favorites.validators');

test('valid UUID passes validation', () => {
  const validUUID = 'a1b2c3d4-e5f6-4a7b-8c9d-000000000001';
  const result = animalIdParamSchema.safeParse(validUUID);
  assert.equal(result.success, true);
  assert.equal(result.data, validUUID);
});

test('invalid UUID string fails with "Invalid animal ID."', () => {
  const result = animalIdParamSchema.safeParse('not-a-uuid');
  assert.equal(result.success, false);
  assert.equal(result.error.issues[0].message, 'Invalid animal ID.');
});

test('empty string fails validation', () => {
  const result = animalIdParamSchema.safeParse('');
  assert.equal(result.success, false);
});

test('null or undefined fails validation', () => {
  const resultNull = animalIdParamSchema.safeParse(null);
  assert.equal(resultNull.success, false);
  const resultUndef = animalIdParamSchema.safeParse(undefined);
  assert.equal(resultUndef.success, false);
});

