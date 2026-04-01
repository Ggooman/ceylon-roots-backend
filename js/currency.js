// ============================================
// CEYLON ROOTS — Auto Currency Detection
// ============================================

const SGD_RATES = { SGD: 1, USD: 0.74 };
let currentCurrency = "SGD";

async function detectCurrency() {
  try {
    const res  = await fetch("https://ipapi.co/json/");
    const data = await res.json();
    const country = data.country_code;

    // Use USD for non-Singapore visitors
    if (country === "SG") {
      currentCurrency = "SGD";
    } else {
      currentCurrency = "USD";
    }
  } catch (e) {
    currentCurrency = "SGD"; // fallback
  }

  updateCurrencyDisplay();
  updateProductPrices();
}

function updateCurrencyDisplay() {
  const el = document.getElementById("currencyDisplay");
  if (el) el.textContent = currentCurrency;
}

function updateProductPrices() {
  // Update featured product cards on homepage
  document.querySelectorAll(".product-price").forEach(el => {
    const sgd = parseFloat(el.getAttribute("data-sgd"));
    const usd = parseFloat(el.getAttribute("data-usd"));
    const price = currentCurrency === "SGD" ? sgd : usd;

    const currEl  = el.querySelector("[id$='-currency']");
    const priceEl = el.querySelector("[id$='-price']");
    if (currEl)  currEl.textContent  = currentCurrency;
    if (priceEl) priceEl.textContent = price.toFixed(2);
  });

  // Also update any .price-tag elements on products page
  document.querySelectorAll(".price-tag").forEach(el => {
    const sgd = parseFloat(el.getAttribute("data-sgd"));
    const usd = parseFloat(el.getAttribute("data-usd"));
    if (!isNaN(sgd) && !isNaN(usd)) {
      const price = currentCurrency === "SGD" ? sgd : usd;
      el.textContent = `${currentCurrency} ${price.toFixed(2)}`;
    }
  });
}

// Expose for other pages
window.getCurrentCurrency = () => currentCurrency;

// Run on page load
detectCurrency();