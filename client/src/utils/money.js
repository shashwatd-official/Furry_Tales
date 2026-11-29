/**
 * Money helpers — integer paise arithmetic for the browser.
 * NEVER use JavaScript floating-point for price math.
 * Server sends prices as strings like "499.99".
 * Browser converts to paise (integer) for all arithmetic.
 */

/**
 * Convert a price string (e.g. "499.99") to integer paise.
 * @param {string} priceStr
 * @returns {number}
 */
export function priceToPaise(priceStr) {
  const [whole, frac = ''] = String(priceStr).split('.');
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
