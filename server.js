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
// Set SMTP credentials in your .env file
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
  const isPending = order.paymentMethod === 'paynow' || order.paymentMethod === 'nets';

  return {
    subject: `Your Ceylon Roots order is confirmed — ${order.orderRef}`,
    html: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f5f0e8;font-family:'DM Sans',Arial,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:white;border-radius:20px;overflow:hidden;box-shadow:0 8px 32px rgba(59,42,26,0.12);">

    <!-- Header -->
    <div style="background:#2d4a2d;padding:36px 40px;text-align:center;">
      <div style="font-size:22px;font-weight:700;color:white;letter-spacing:-0.01em;">✦ Ceylon Roots</div>
      <div style="color:rgba(255,255,255,0.65);font-size:13px;margin-top:6px;">Authentic Sri Lankan Spices</div>
    </div>

    <!-- Body -->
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

      <!-- Order summary -->
      <div style="background:#faf7f2;border-radius:14px;padding:24px;margin-bottom:28px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9a7a5a;margin-bottom:14px;">
          Order summary — ${order.orderRef}
        </div>
        <table style="width:100%;border-collapse:collapse;">
          ${itemsHtml}
        </table>
        <div style="margin-top:14px;padding-top:14px;border-top:1.5px solid #ddd0b8;">
          <div style="display:flex;justify-content:space-between;font-size:13px;color:#6b4c2a;margin-bottom:6px;">
            <span>Subtotal</span><span>${cur} ${order.subtotal.toFixed(2)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;color:#6b4c2a;margin-bottom:10px;">
            <span>Shipping</span><span>${order.shipping === 0 ? 'Free' : cur + ' ' + order.shipping.toFixed(2)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;color:#3b2a1a;">
            <span>Total</span><span>${cur} ${order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <!-- Shipping + payment info -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:28px;">
        <div style="background:#faf7f2;border-radius:12px;padding:16px 18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9a7a5a;margin-bottom:8px;">Ship to</div>
          <div style="font-size:13px;color:#3b2a1a;line-height:1.65;">
            ${order.customer.firstName} ${order.customer.lastName}<br>
            ${order.shipping.address1}${order.shipping.address2 ? ', ' + order.shipping.address2 : ''}<br>
            ${order.shipping.city} ${order.shipping.postal}<br>
            ${order.shipping.country}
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

      <!-- Delivery info -->
      <div style="text-align:center;padding:20px;background:rgba(45,74,45,0.06);border-radius:14px;margin-bottom:28px;">
        <div style="font-size:14px;font-weight:600;color:#2d4a2d;">📦 Estimated delivery</div>
        <div style="font-size:13px;color:#6b4c2a;margin-top:4px;">
          Singapore: <strong>3–5 business days</strong> &nbsp;|&nbsp; International: <strong>7–14 business days</strong>
        </div>
      </div>

      <p style="font-size:13px;color:#9a7a5a;text-align:center;line-height:1.7;margin:0;">
        Questions? Reply to this email or chat with us on
        <a href="https://wa.me/6591234567" style="color:#2d4a2d;font-weight:600;">WhatsApp</a>.
      </p>
    </div>

    <!-- Footer -->
    <div style="background:#3b2a1a;padding:24px 40px;text-align:center;">
      <div style="font-size:14px;color:rgba(255,255,255,0.5);">
        © 2026 Ceylon Roots · Authentic Sri Lankan Spices
      </div>
    </div>
  </div>
</body>
</html>`
  };
}

function buildOwnerEmail(order) {
  const cur = order.currency || 'SGD';
  const payLabels = { card: 'Visa / Mastercard (Stripe)', paynow: 'PayNow — awaiting payment', nets: 'NETS — awaiting payment' };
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
Shipping:  ${order.shipping === 0 ? 'Free' : cur + ' ' + order.shipping.toFixed(2)}
Total:     ${cur} ${order.total.toFixed(2)}

Payment: ${payLabels[order.paymentMethod] || order.paymentMethod}
${order.stripePaymentId ? 'Stripe ID: ' + order.stripePaymentId : ''}

Ship to:
${order.shipping.address1}${order.shipping.address2 ? ', ' + order.shipping.address2 : ''}
${order.shipping.city} ${order.shipping.postal}
${order.shipping.country}

${order.notes ? 'Notes: ' + order.notes : ''}
    `.trim()
  };
}

async function sendOrderEmails(order) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('⚠️  SMTP not configured — skipping email notifications. Add SMTP_USER and SMTP_PASS to .env');
    return;
  }

  try {
    // 1. Customer confirmation email
    const customerMail = buildCustomerEmail(order);
    await transporter.sendMail({
      from: `"Ceylon Roots" <${process.env.SMTP_USER}>`,
      to:   order.customer.email,
      subject: customerMail.subject,
      html:    customerMail.html,
    });
    console.log(`📧 Customer email sent to ${order.customer.email}`);

    // 2. Store owner notification
    const ownerMail = buildOwnerEmail(order);
    await transporter.sendMail({
      from:    `"Ceylon Roots Orders" <${process.env.SMTP_USER}>`,
      to:      process.env.OWNER_EMAIL || process.env.SMTP_USER,
      subject: ownerMail.subject,
      text:    ownerMail.text,
    });
    console.log(`📧 Owner notification sent`);

  } catch (err) {
    // Don't crash the order — email is best-effort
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
      customer, shipping, items,
      currency, subtotal, shipping: shippingCost,
      total, paymentMethod, stripePaymentId,
      orderRef, notes, date
    } = req.body;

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
          customer.firstName, customer.lastName, customer.phone,
          shipping.address1, shipping.address2 || '',
          shipping.city, shipping.postal, shipping.country,
          customerId
        ]
      );
    } else {
      const [result] = await conn.query(
        `INSERT INTO customers
          (first_name, last_name, email, phone, address1, address2, city, postal_code, country)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          customer.firstName, customer.lastName, customer.email, customer.phone,
          shipping.address1, shipping.address2 || '',
          shipping.city, shipping.postal, shipping.country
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
        orderRef, customerId, currency,
        subtotal, shippingCost, total,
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
    console.log(`✅ Order saved: ${orderRef} | ${customer.firstName} ${customer.lastName} | ${currency} ${total}`);

    // 5. Send email notifications (non-blocking)
    sendOrderEmails({
      orderRef, date, customer, shipping, items,
      currency, subtotal, shipping: shippingCost, total,
      paymentMethod, stripePaymentId, notes
    });

    res.json({ success: true, orderId, orderRef });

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

    // Check if email already registered
    const [existing] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
    }

    // Hash password with SHA-256 + salt
    // NOTE: For production, use bcrypt: npm install bcrypt
    const salt         = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.createHash('sha256').update(password + salt).digest('hex');

    const [result] = await db.query(
      `INSERT INTO users (first_name, last_name, email, phone, password_hash, password_salt)
       VALUES (?,?,?,?,?,?)`,
      [firstName, lastName, email, phone || null, passwordHash, salt]
    );

    console.log(`✅ New user registered: ${email}`);

    res.json({
      success: true,
      user: { id: result.insertId, firstName, lastName, email }
    });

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
      user: {
        id:        user.id,
        firstName: user.first_name,
        lastName:  user.last_name,
        email:     user.email
      }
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