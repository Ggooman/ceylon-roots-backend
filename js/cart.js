// ============================================
// CEYLON ROOTS — Cart Logic
// ============================================

function getCart() {
  return JSON.parse(localStorage.getItem("ceylonCart") || "[]");
}

function saveCart(cart) {
  localStorage.setItem("ceylonCart", JSON.stringify(cart));
  updateCartCount();
}

function addToCart(id, name, priceSGD, priceUSD, qty = 1) {
  const cart = getCart();
  const existing = cart.find(i => i.id === id);

  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ id, name, priceSGD, priceUSD, qty });
  }

  saveCart(cart);
  showToast(`${name} added to cart!`);
}

function removeFromCart(id) {
  let cart = getCart();
  cart = cart.filter(i => i.id !== id);
  saveCart(cart);
}

function updateCartCount() {
  const cart = getCart();
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  document.querySelectorAll("#cartCount").forEach(el => el.textContent = count);
}

function getCartTotal(currency = "SGD") {
  const cart = getCart();
  return cart.reduce((sum, item) => {
    const price = currency === "SGD" ? item.priceSGD : item.priceUSD;
    return sum + (price * item.qty);
  }, 0);
}

function showToast(msg) {
  let toast = document.getElementById("cartToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "cartToast";
    toast.style.cssText = `
      position: fixed; bottom: 6rem; left: 50%; transform: translateX(-50%);
      background: #2d4a2d; color: white; padding: 0.7rem 1.5rem;
      border-radius: 50px; font-size: 0.88rem; font-weight: 600;
      z-index: 9999; opacity: 0; transition: opacity 0.3s;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = "1";
  setTimeout(() => { toast.style.opacity = "0"; }, 2500);
}

// Expose globally
window.addToCart    = addToCart;
window.removeFromCart = removeFromCart;
window.getCart      = getCart;
window.getCartTotal = getCartTotal;

updateCartCount();