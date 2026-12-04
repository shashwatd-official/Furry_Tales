/**
 * Money helpers — integer paise arithmetic for the browser.
 * NEVER use JavaScript floating-point for price math.
 * Server sends prices as strings like "499.99".
 * Browser converts to paise (integer) for all arithmetic.
 */

const PRICE_REGEX = /^\d{1,5}(\.\d{1,2})?$/;

/**
 * Convert a price string (e.g. "499.99") to integer paise.
 * Throws an Error for anything not matching ^\d{1,5}(\.\d{1,2})?$.
 *
 * @param {string} priceStr
 * @returns {number}
 * @throws {Error} if priceStr is not a string or doesn't match the format
 */
export function priceToPaise(priceStr) {
  if (typeof priceStr !== 'string' || !PRICE_REGEX.test(priceStr)) {
    throw new Error(`Invalid price: "${priceStr}". Expected format like "199.99" or "5".`);
  }
  const [whole, frac = ''] = priceStr.split('.');
  const p = frac.padEnd(2, '0').slice(0, 2);
  return parseInt(whole, 10) * 100 + parseInt(p, 10);
}

/**
 * Convert integer paise to display string with ₹ and en-IN grouping.
 * @param {number} paise
 * @returns {string}
 */
export function paiseToDisplay(paise) {
  const rupees = paise / 100;
  return '₹' + rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Sum an array of paise values.
 * @param {number[]} arr
 * @returns {number}
 */
export function sumPaise(arr) {
  return arr.reduce((a, b) => a + b, 0);
}
