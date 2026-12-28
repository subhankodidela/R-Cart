const productsEl = document.querySelector('#products');
const cartCountEl = document.querySelector('#cart-count');
const cartTotalEl = document.querySelector('#cart-total');
const form = document.querySelector('#checkout-form');
const messageEl = document.querySelector('#checkout-message');

async function refreshCart() {
  const response = await fetch('/api/cart');
  const cart = await response.json();
  cartCountEl.textContent = `${cart.count} item${cart.count === 1 ? '' : 's'}`;
  cartTotalEl.textContent = `$${cart.subtotal.toFixed(2)}`;
}

async function loadProducts() {
  const response = await fetch('/api/products');
  const catalog = await response.json();
  productsEl.innerHTML = catalog.items.map((product) => `
    <article class="product">
      <h3>${product.name}</h3>
      <p>${product.description}</p>
      <p><strong>$${product.price.toFixed(2)}</strong></p>
      <button type="button" data-product-id="${product.id}">Add to cart</button>
    </article>`).join('');
}

productsEl.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-product-id]');
  if (!button) return;
  await fetch('/api/cart/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: button.dataset.productId, quantity: 1 })
  });
  await refreshCart();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const response = await fetch('/api/checkout/credit-card', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: 'order-' + Date.now(),
      cardholderName: data.get('cardholderName'),
      cardNumber: data.get('cardNumber'),
      expiry: data.get('expiry'),
      cvv: data.get('cvv')
    })
  });
  const result = await response.json();
  messageEl.textContent = result.message;
  messageEl.className = result.status === 'approved' ? 'success' : 'error';
  if (result.status === 'approved') form.reset();
});

loadProducts();
refreshCart();
