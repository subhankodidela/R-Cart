const normalizeCardNumber = (cardNumber = '') => String(cardNumber).replace(/\s+/g, '');

function validateCardDetails(input = {}) {
  const errors = [];
  const cardholderName = String(input.cardholderName || '').trim();
  const cardNumber = normalizeCardNumber(input.cardNumber);
  const expiry = String(input.expiry || '').trim();
  const cvv = String(input.cvv || '').trim();

  if (!cardholderName) {
    errors.push('cardholderName is required.');
  }

  if (!/^\d{16}$/.test(cardNumber)) {
    errors.push('cardNumber must contain exactly 16 digits.');
  }

  if (!/^(0[1-9]|1[0-2])\/(\d{2})$/.test(expiry)) {
    errors.push('expiry must use MM/YY format.');
  }

  if (!/^\d{3,4}$/.test(cvv)) {
    errors.push('cvv must be a 3- or 4-digit number.');
  }

  return { isValid: errors.length === 0, errors };
}

function maskCardNumber(cardNumber = '') {
  const digits = normalizeCardNumber(cardNumber);
  if (digits.length < 4) {
    return '****';
  }
  return '************' + digits.slice(-4);
}

function authorizeCardPayment({ amount = 0, orderId = 'order-unknown', cardNumber = '' }) {
  const sanitizedAmount = Number(amount || 0);
  const result = {
    status: 'approved',
    authorizationId: 'auth_' + Date.now(),
    orderId,
    amount: sanitizedAmount,
    maskedCardNumber: maskCardNumber(cardNumber),
  };

  if (!Number.isFinite(sanitizedAmount) || sanitizedAmount <= 0) {
    throw new Error('Payment amount must be a positive number.');
  }

  return result;
}

module.exports = {
  validateCardDetails,
  maskCardNumber,
  authorizeCardPayment,
};
