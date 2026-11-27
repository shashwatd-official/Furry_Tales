'use strict';

const { z } = require('zod');

/**
 * Validate :animalId route parameter.
 * Must be a valid UUID.
 */
const animalIdParamSchema = z
  .string({ required_error: 'Animal ID is required.' })
  .uuid('Invalid animal ID.');

module.exports = {
  animalIdParamSchema,
};

