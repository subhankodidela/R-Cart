const express = require('express');
const products = require('../data/products.json');
const { validateCardDetails, authorizeCardPayment } = require('./payment-service');

const app = express();
const PORT = process.env.PORT || 3000;

let cart = [];

app.use(express.json());
app.use(express.static('public'));

function findProductById(productId) {
  return products.find((product) => product.id === productId);
}

function calculateCartSubtotal() {
  const subtotal = cart.reduce((total, item) => {
    const product = findProductById(item.productId);
    return total + (product ? product.price * item.quantity : 0);
  }, 0);
  return Number(subtotal.toFixed(2));
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'R-Cart is running successfully.'
  });
});

app.get('/api/products', (req, res) => {
  res.json({
    count: products.length,
    items: products
  });
});

app.get('/api/cart', (req, res) => {
  res.json({
    count: cart.length,
    items: cart,
    subtotal: calculateCartSubtotal(),
  });
});

app.post('/api/cart/add', (req, res) => {
  const { productId, quantity = 1 } = req.body || {};

  if (!productId) {
    return res.status(400).json({ error: 'productId is required.' });
  }

  const product = findProductById(productId);

  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const qty = Number(quantity);

  if (!Number.isInteger(qty) || qty < 1) {
    return res.status(400).json({ error: 'quantity must be a positive integer.' });
  }

  const existingItem = cart.find((item) => item.productId === productId);

  if (existingItem) {
    existingItem.quantity += qty;
  } else {
    cart.push({ productId, quantity: qty });
  }

  return res.status(201).json({
    message: 'Product added to cart.',
    item: { productId, quantity: qty }
  });
});

app.post('/api/checkout/credit-card', (req, res) => {
  const {
    orderId = 'order-unknown',
    cardholderName,
    cardNumber,
    expiry,
    cvv,
  } = req.body || {};

  const validation = validateCardDetails({
    cardholderName,
    cardNumber,
    expiry,
    cvv,
  });

  if (!validation.isValid) {
    return res.status(400).json({
      status: 'rejected',
      message: 'Card information is invalid.',
      errors: validation.errors,
    });
  }

  try {
    const payment = authorizeCardPayment({
      amount: calculateCartSubtotal(),
      orderId,
      cardNumber,
    });

    return res.status(200).json({
      status: 'approved',
      message: 'Credit card payment authorized successfully.',
      payment,
    });
  } catch (error) {
    return res.status(400).json({
      status: 'rejected',
      message: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`R-Cart server running on http://localhost:${PORT}`);
});
