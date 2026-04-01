// ============================================
// CEYLON ROOTS — Node.js Backend Server
// Express + Stripe + MySQL + Nodemailer + Auth
// ============================================

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const stripe     = require('stripe')(process.env.STRIPE_SECRET_KEY);
const path       = require('path');
const crypto     = require('crypto');
const nodemailer = require('nodemailer');
const db         = require('./db');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE ──
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ============================================
// EMAIL — Nodemailer setup
// ============================================
const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// ── HEALTH CHECK ──
app.get('/api/health', (req, res) => {
  res.json({ status: '🌿 Ceylon Roots server is running!' });
});

// ============================================
// GROQ — Chatbot proxy (keeps API key hidden)
// ============================================
app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body;

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: 'GROQ_API_KEY not configured on server.' });
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        max_tokens: 300,
        temperature: 0.7
      })
    });

    const data = await response.json();
    res.json(data);

  } catch (err) {
    console.error('Groq proxy error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// EMAIL HELPERS
// ============================================
function buildCustomerEmail(order) {
  const cur    = order.currency || 'SGD';
  const payLabels = { card: 'Visa / Mastercard', paynow: 'PayNow', nets: 'NETS' };
  const itemsHtml = order.items.map(i => {
    const price = cur === 'SGD' ? i.priceSGD : i.priceUSD;
    return `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #ede8de;font-size:14px;color:#3b2a1a;">${i.name}</td>
        <td style="padding:10px 0;border-bottom:1px solid #ede8de;text-align:center;font-size:14px;color:#6b4c2a;">×${i.qty}</td>
        <td style="padding:10px 0;border-bottom:1px solid #ede8de;text-align:right;font-size:14px;font-weight:600;color:#3b2a1a;">${cur} ${(price * i.qty).toFixed(2)}</td>
      </tr>`;
  }).join('');

  const dateStr = new Date(order.date).toLocaleDateString('en-SG', { day:'numeric', month:'long', year:'numeric' });
  const isPending = order.paymentMethod === 'paynow';

  return {
    subject: `Your Ceylon Roots order is confirmed — ${order.orderRef}`,
    html: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f5f0e8;font-family:'DM Sans',Arial,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:white;border-radius:20px;overflow:hidden;box-shadow:0 8px 32px rgba(59,42,26,0.12);">
    <div style="background:#2d4a2d;padding:36px 40px;text-align:center;">
      <div style="font-size:22px;font-weight:700;color:white;letter-spacing:-0.01em;">✦ Ceylon Roots</div>
      <div style="color:rgba(255,255,255,0.65);font-size:13px;margin-top:6px;">Authentic Sri Lankan Spices</div>
    </div>
    <div style="padding:36px 40px;">
      <div style="font-size:13px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#c8943a;margin-bottom:8px;">
        ${isPending ? 'ORDER RECEIVED' : 'ORDER CONFIRMED'}
      </div>
      <h1 style="font-size:26px;font-weight:700;color:#3b2a1a;margin:0 0 8px;letter-spacing:-0.01em;">
        ${isPending ? 'We received your order!' : 'Your order is confirmed!'}
      </h1>
      <p style="font-size:15px;color:#6b4c2a;line-height:1.7;margin:0 0 28px;">
        Hi ${order.customer.firstName}, thank you for shopping with Ceylon Roots.
        ${isPending
          ? `Your order <strong>${order.orderRef}</strong> has been placed and is awaiting your ${payLabels[order.paymentMethod]} payment.`
          : `Your order <strong>${order.orderRef}</strong> has been paid and is being prepared.`
        }
      </p>
      ${isPending ? `
      <div style="background:#faf7f2;border:1.5px dashed #ddd0b8;border-radius:14px;padding:20px 24px;margin-bottom:28px;">
        <div style="font-size:13px;font-weight:700;color:#2d4a2d;margin-bottom:6px;">⏳ Payment pending</div>
        <p style="font-size:13px;color:#6b4c2a;margin:0;line-height:1.6;">
          Please complete your <strong>${payLabels[order.paymentMethod]}</strong> payment to confirm your order.
          Once payment is received, we'll begin packing your spices right away.
        </p>
      </div>` : ''}
      <div style="background:#faf7f2;border-radius:14px;padding:24px;margin-bottom:28px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9a7a5a;margin-bottom:14px;">
          Order summary — ${order.orderRef}
        </div>
        <table style="width:100%;border-collapse:collapse;">${itemsHtml}</table>
        <div style="margin-top:14px;padding-top:14px;border-top:1.5px solid #ddd0b8;">
          <div style="display:flex;justify-content:space-between;font-size:13px;color:#6b4c2a;margin-bottom:6px;">
            <span>Subtotal</span><span>${cur} ${order.subtotal.toFixed(2)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;color:#6b4c2a;margin-bottom:10px;">
            <span>Shipping</span><span>${order.shippingCost === 0 ? 'Free' : cur + ' ' + order.shippingCost.toFixed(2)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;color:#3b2a1a;">
            <span>Total</span><span>${cur} ${order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:28px;">
        <div style="background:#faf7f2;border-radius:12px;padding:16px 18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9a7a5a;margin-bottom:8px;">Ship to</div>
          <div style="font-size:13px;color:#3b2a1a;line-height:1.65;">
            ${order.customer.firstName} ${order.customer.lastName}<br>
            ${order.shippingAddress.address1}${order.shippingAddress.address2 ? ', ' + order.shippingAddress.address2 : ''}<br>
            ${order.shippingAddress.city} ${order.shippingAddress.postal}<br>
            ${order.shippingAddress.country}
          </div>
        </div>
        <div style="background:#faf7f2;border-radius:12px;padding:16px 18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9a7a5a;margin-bottom:8px;">Payment</div>
          <div style="font-size:13px;color:#3b2a1a;line-height:1.65;">
            ${payLabels[order.paymentMethod] || order.paymentMethod}<br>
            <span style="color:#9a7a5a;">${dateStr}</span>
          </div>
        </div>
      </div>
      <div style="text-align:center;padding:20px;background:rgba(45,74,45,0.06);border-radius:14px;margin-bottom:28px;">
        <div style="font-size:14px;font-weight:600;color:#2d4a2d;">📦 Estimated delivery</div>
        <div style="font-size:13px;color:#6b4c2a;margin-top:4px;">
          Singapore: <strong>3–5 business days</strong> &nbsp;|&nbsp; International: <strong>7–14 business days</strong>
        </div>
      </div>
      <p style="font-size:13px;color:#9a7a5a;text-align:center;line-height:1.7;margin:0;">
        Questions? Reply to this email or chat with us on
        <a href="https://wa.me/6587250726" style="color:#2d4a2d;font-weight:600;">WhatsApp</a>.
      </p>
    </div>
    <div style="background:#3b2a1a;padding:24px 40px;text-align:center;">
      <div style="font-size:14px;color:rgba(255,255,255,0.5);">© 2026 Ceylon Roots · Authentic Sri Lankan Spices</div>
    </div>
  </div>
</body>
</html>`
  };
}

function buildOwnerEmail(order) {
  const cur = order.currency || 'SGD';
  const payLabels = { card: 'Visa / Mastercard (Stripe)', paynow: 'PayNow — awaiting payment' };
  const itemsList = order.items.map(i => `• ${i.name} × ${i.qty}`).join('\n');
  return {
    subject: `[New Order] ${order.orderRef} — ${cur} ${order.total.toFixed(2)} from ${order.customer.firstName} ${order.customer.lastName}`,
    text: `
New order received on Ceylon Roots!

Order: ${order.orderRef}
Customer: ${order.customer.firstName} ${order.customer.lastName}
Email: ${order.customer.email}
Phone: ${order.customer.phone}

Items:
${itemsList}

Subtotal:  ${cur} ${order.subtotal.toFixed(2)}
Shipping:  ${order.shippingCost === 0 ? 'Free' : cur + ' ' + order.shippingCost.toFixed(2)}
Total:     ${cur} ${order.total.toFixed(2)}

Payment: ${payLabels[order.paymentMethod] || order.paymentMethod}
${order.stripePaymentId ? 'Stripe ID: ' + order.stripePaymentId : ''}

Ship to:
${order.shippingAddress.address1}${order.shippingAddress.address2 ? ', ' + order.shippingAddress.address2 : ''}
${order.shippingAddress.city} ${order.shippingAddress.postal}
${order.shippingAddress.country}

${order.notes ? 'Notes: ' + order.notes : ''}
    `.trim()
  };
}

async function sendOrderEmails(order) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('⚠️  SMTP not configured — skipping email notifications.');
    return;
  }
  try {
    const customerMail = buildCustomerEmail(order);
    await transporter.sendMail({
      from: `"Ceylon Roots" <${process.env.SMTP_USER}>`,
      to:   order.customer.email,
      subject: customerMail.subject,
      html:    customerMail.html,
    });
    console.log(`📧 Customer email sent to ${order.customer.email}`);

    const ownerMail = buildOwnerEmail(order);
    await transporter.sendMail({
      from:    `"Ceylon Roots Orders" <${process.env.SMTP_USER}>`,
      to:      process.env.OWNER_EMAIL || process.env.SMTP_USER,
      subject: ownerMail.subject,
      text:    ownerMail.text,
    });
    console.log(`📧 Owner notification sent`);
  } catch (err) {
    console.error('❌ Email send error:', err.message);
  }
}

// ============================================
// STRIPE — Create Payment Intent
// ============================================
app.post('/api/create-payment-intent', async (req, res) => {
  try {
    const { amount, currency, customerName, customerEmail, orderItems } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid order amount.' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: currency.toLowerCase(),
      payment_method_types: ['card'],
      metadata: {
        customerName:  customerName  || 'N/A',
        customerEmail: customerEmail || 'N/A',
        orderItems:    JSON.stringify(orderItems || []).slice(0, 500),
        store: 'Ceylon Roots'
      },
      description: `Ceylon Roots order — ${customerName || 'Customer'}`
    });

    res.json({
      clientSecret:    paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });

  } catch (err) {
    console.error('Stripe error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// MYSQL — Save Order after Payment
// ============================================
app.post('/api/save-order', async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const {
      customer, shipping, shippingAddress, items,
      currency, subtotal, shippingCost,
      total, paymentMethod, stripePaymentId,
      id, orderRef, notes, date
    } = req.body;

    // Support both field name versions
    const ref     = id || orderRef || ('CR-' + Date.now());
    const shipAddr = shippingAddress || shipping || {};
    const shipCost = shippingCost !== undefined ? shippingCost : 0;

    // 1. Save or update customer
    const [existing] = await conn.query(
      'SELECT id FROM customers WHERE email = ? LIMIT 1',
      [customer.email]
    );

    let customerId;
    if (existing.length > 0) {
      customerId = existing[0].id;
      await conn.query(
        `UPDATE customers SET first_name=?, last_name=?, phone=?,
          address1=?, address2=?, city=?, postal_code=?, country=?
         WHERE id=?`,
        [
          customer.firstName, customer.lastName, customer.phone || '',
          shipAddr.address1 || '', shipAddr.address2 || '',
          shipAddr.city || '', shipAddr.postal || '', shipAddr.country || '',
          customerId
        ]
      );
    } else {
      const [result] = await conn.query(
        `INSERT INTO customers
          (first_name, last_name, email, phone, address1, address2, city, postal_code, country)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          customer.firstName, customer.lastName, customer.email, customer.phone || '',
          shipAddr.address1 || '', shipAddr.address2 || '',
          shipAddr.city || '', shipAddr.postal || '', shipAddr.country || ''
        ]
      );
      customerId = result.insertId;
    }

    // 2. Save order
    const [orderResult] = await conn.query(
      `INSERT INTO orders
        (order_ref, customer_id, currency, subtotal, shipping_cost, total,
         payment_method, stripe_payment_id, status, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        ref, customerId, currency,
        subtotal, shipCost, total,
        paymentMethod, stripePaymentId || null,
        paymentMethod === 'card' ? 'paid' : 'awaiting_payment',
        notes || ''
      ]
    );
    const orderId = orderResult.insertId;

    // 3. Save each product in the order
    for (const item of items) {
      await conn.query(
        `INSERT INTO order_items
          (order_id, product_key, product_name, quantity, price_sgd, price_usd)
         VALUES (?,?,?,?,?,?)`,
        [orderId, item.id, item.name, item.qty, item.priceSGD, item.priceUSD]
      );
    }

    // 4. Save payment record
    await conn.query(
      `INSERT INTO payments
        (order_id, stripe_payment_id, payment_method, currency, amount, status, paid_at)
       VALUES (?,?,?,?,?,?,?)`,
      [
        orderId, stripePaymentId || null,
        paymentMethod, currency, total,
        paymentMethod === 'card' ? 'paid' : 'pending',
        paymentMethod === 'card' ? new Date() : null
      ]
    );

    await conn.commit();
    console.log(`✅ Order saved: ${ref} | ${customer.firstName} ${customer.lastName} | ${currency} ${total}`);

    // 5. Send email notifications (non-blocking)
    sendOrderEmails({
      orderRef: ref, date, customer,
      shippingAddress: shipAddr,
      items, currency, subtotal,
      shippingCost: shipCost, total,
      paymentMethod, stripePaymentId, notes
    });

    res.json({ success: true, orderId, orderRef: ref });

  } catch (err) {
    await conn.rollback();
    console.error('❌ Save order error:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// ============================================
// AUTH — Register
// ============================================
app.post('/api/auth/register', async (req, res) => {
  try {
    const { firstName, lastName, email, phone, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ error: 'All required fields must be filled in.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const [existing] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
    }

    const salt         = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.createHash('sha256').update(password + salt).digest('hex');

    const [result] = await db.query(
      `INSERT INTO users (first_name, last_name, email, phone, password_hash, password_salt)
       VALUES (?,?,?,?,?,?)`,
      [firstName, lastName, email, phone || null, passwordHash, salt]
    );

    console.log(`✅ New user registered: ${email}`);
    res.json({ success: true, user: { id: result.insertId, firstName, lastName, email } });

  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ============================================
// AUTH — Login
// ============================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [users] = await db.query(
      'SELECT id, first_name, last_name, email, password_hash, password_salt FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (!users.length) {
      return res.status(401).json({ error: 'No account found with this email address.' });
    }

    const user = users[0];
    const hash = crypto.createHash('sha256').update(password + user.password_salt).digest('hex');

    if (hash !== user.password_hash) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }

    console.log(`✅ User logged in: ${email}`);
    res.json({
      success: true,
      user: { id: user.id, firstName: user.first_name, lastName: user.last_name, email: user.email }
    });

  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ============================================
// MYSQL — View all orders
// ============================================
app.get('/api/orders', async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.order_ref, o.status, o.currency, o.total,
             o.payment_method, o.created_at,
             c.first_name, c.last_name, c.email, c.phone
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      ORDER BY o.created_at DESC
    `);
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// MYSQL — View single order
// ============================================
app.get('/api/orders/:ref', async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT o.*, c.first_name, c.last_name, c.email,
              c.phone, c.address1, c.city, c.postal_code, c.country
       FROM orders o
       JOIN customers c ON o.customer_id = c.id
       WHERE o.order_ref = ?`,
      [req.params.ref]
    );
    if (!orders.length) return res.status(404).json({ error: 'Order not found' });

    const [items] = await db.query(
      'SELECT * FROM order_items WHERE order_id = ?',
      [orders[0].id]
    );

    res.json({ order: orders[0], items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── CATCH ALL ──
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ── START SERVER ──
app.listen(PORT, () => {
  console.log('');
  console.log('🌿 Ceylon Roots server running!');
  console.log(`   http://localhost:${PORT}`);
  console.log('');
});