const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../middleware');

router.use(requireAuth);

// Place an order. Prices come from the database, never from the client.
router.post('/', (req, res, next) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const shippingName = String(req.body.shippingName || '').trim();
  const shippingAddress = String(req.body.shippingAddress || '').trim();
  if (!shippingName || !shippingAddress) return res.status(400).json({ error: 'Enter a name and shipping address.' });

  const wanted = new Map();
  for (const it of items) {
    const id = parseInt(it.productId, 10);
    const qty = parseInt(it.quantity, 10);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return res.status(400).json({ error: 'Your cart contains an invalid item.' });
    }
    wanted.set(id, (wanted.get(id) || 0) + qty);
  }
  if (wanted.size === 0) return res.status(400).json({ error: 'Your cart is empty.' });

  try {
    const order = db.transaction(() => {
      const getP = db.prepare('SELECT id, name, price_cents, stock FROM products WHERE id = ?');
      const lines = [];
      let total = 0;
      for (const [id, qty] of wanted) {
        const p = getP.get(id);
        if (!p) throw Object.assign(new Error('An item in your cart is no longer sold.'), { status: 409 });
        if (p.stock < qty) {
          throw Object.assign(new Error(
            p.stock === 0 ? `${p.name} is sold out. Remove it from your cart.` : `Only ${p.stock} of ${p.name} left. Lower the quantity.`),
            { status: 409 });
        }
        total += p.price_cents * qty;
        lines.push({ p, qty });
      }
      const { lastInsertRowid } = db.prepare(
        'INSERT INTO orders (user_id, total_cents, shipping_name, shipping_address) VALUES (?,?,?,?)'
      ).run(req.user.id, total, shippingName, shippingAddress);
      const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, unit_price_cents, quantity) VALUES (?,?,?,?,?)');
      const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
      for (const { p, qty } of lines) { addItem.run(lastInsertRowid, p.id, p.name, p.price_cents, qty); dec.run(qty, p.id); }
      return db.prepare('SELECT id, total_cents, status, created_at FROM orders WHERE id = ?').get(lastInsertRowid);
    });
    res.status(201).json(order);
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    next(e);
  }
});

router.get('/', (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id);
  const getItems = db.prepare(
    `SELECT i.product_id AS productId, i.name, i.unit_price_cents AS unitPriceCents, i.quantity,
            p.image, p.shape, p.color
     FROM order_items i LEFT JOIN products p ON p.id = i.product_id
     WHERE i.order_id = ? ORDER BY i.id`);
  res.json(orders.map((o) => ({ ...o, items: getItems.all(o.id) })));
});

module.exports = router;
