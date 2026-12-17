const decimals = { JPY: 0, KWD: 3 };
const symbols = { USD: '$', EUR: '€', JPY: '¥', KWD: 'KD ' };

// amount is in the smallest unit of the currency: cents for USD, yen for JPY.
export function formatMoney(amount, currency = 'USD') {
  const digits = decimals[currency] ?? 2;
  const value = (Math.abs(amount) / 10 ** digits).toLocaleString('en-US', {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  return (amount < 0 ? '-' : '') + (symbols[currency] ?? currency + ' ') + value;
}
