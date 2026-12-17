// Cloudflare Worker: the same API as the Express app, backed by D1 (SQLite).
// Static files in /public are served by Workers Assets; only /api/* runs this code.

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ITER = 100000; // Workers' PBKDF2 maximum

/* ---------- passwords and tokens (Web Crypto) ---------- */
async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return `pbkdf2$${ITER}$${b64u(salt)}$${b64u(bits)}`;
}
async function checkPassword(password, stored) {
  const [, iter, salt, hash] = stored.split('$');
  if (Number(iter) !== ITER) return false;
  return (await hashPassword(password, unb64u(salt))) === `pbkdf2$${iter}$${salt}$${hash}`;
}
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function signToken(user, secret) {
  const body = b64u(enc.encode(JSON.stringify({ id: user.id, name: user.name, email: user.email, exp: Math.floor(Date.now() / 1000) + 7 * 86400 })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
  return `${body}.${b64u(sig)}`;
}
async function readToken(token, secret) {
  try {
    const [body, sig] = token.split('.');
    if (!await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(sig), enc.encode(body))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}

/* ---------- helpers ---------- */
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const fail = (status, error) => json({ error }, status);
const getCookie = (req, name) => (req.headers.get('Cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1];
const cookie = (req, value, maxAge) =>
  `token=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
const shapeProduct = (p) => ({ ...p, details: JSON.parse(p.details) });

async function currentUser(req, env) {
  const t = getCookie(req, 'token');
  return t ? readToken(t, env.JWT_SECRET) : null;
}

/* ---------- routes ---------- */
async function products(req, env, url, id) {
  if (id !== undefined) {
    const n = parseInt(id, 10);
    const p = Number.isInteger(n) ? await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(n).first() : null;
    return p ? json(shapeProduct(p)) : fail(404, 'Product not found.');
  }
  const where = [], params = [];
  const category = url.searchParams.get('category'), q = url.searchParams.get('q');
  if (category) { where.push('category = ?'); params.push(category); }
  if (q) { where.push('(name LIKE ? OR description LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  const { results } = await env.DB.prepare(`SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`).bind(...params).all();
  return json(results.map(shapeProduct));
}

async function auth(req, env, action) {
  if (action === 'me') {
    const u = await currentUser(req, env);
    return json({ user: u ? publicUser(u) : null });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': cookie(req, '', 0) });
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (action === 'register') {
    const name = String(body.name || '').trim();
    if (!name) return fail(400, 'Enter your name.');
    if (!EMAIL_RE.test(email)) return fail(400, 'Enter a valid email address.');
    if (password.length < 8) return fail(400, 'Password must be at least 8 characters.');
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) {
      return fail(409, 'An account with that email already exists. Try logging in.');
    }
    const r = await env.DB.prepare('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)').bind(name, email, await hashPassword(password)).run();
    const user = { id: r.meta.last_row_id, name, email };
    return json({ user }, 201, { 'Set-Cookie': cookie(req, await signToken(user, env.JWT_SECRET), 7 * 86400) });
  }
  if (action === 'login') {
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (!u || !(await checkPassword(password, u.password_hash))) return fail(401, 'Email or password is incorrect.');
    const user = publicUser(u);
    return json({ user }, 200, { 'Set-Cookie': cookie(req, await signToken(user, env.JWT_SECRET), 7 * 86400) });
  }
  return fail(404, 'Not found.');
}

async function placeOrder(req, env, user) {
  const body = await req.json().catch(() => ({}));
  const shippingName = String(body.shippingName || '').trim();
  const shippingAddress = String(body.shippingAddress || '').trim();
  if (!shippingName || !shippingAddress) return fail(400, 'Enter a name and shipping address.');

  const wanted = new Map();
  for (const it of Array.isArray(body.items) ? body.items : []) {
    const id = parseInt(it.productId, 10), qty = parseInt(it.quantity, 10);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 99) return fail(400, 'Your cart contains an invalid item.');
    wanted.set(id, (wanted.get(id) || 0) + qty);
  }
  if (!wanted.size) return fail(400, 'Your cart is empty.');

  const ids = [...wanted.keys()];
  const { results: rows } = await env.DB.prepare(
    `SELECT id, name, price_cents, stock FROM products WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  if (rows.length !== ids.length) return fail(409, 'An item in your cart is no longer sold.');

  let total = 0;
  for (const p of rows) {
    const qty = wanted.get(p.id);
    if (p.stock < qty) return fail(409, p.stock === 0 ? `${p.name} is sold out. Remove it from your cart.` : `Only ${p.stock} of ${p.name} left. Lower the quantity.`);
    total += p.price_cents * qty;
  }

  // One batch = one transaction. The CHECK (stock >= 0) on products makes the whole batch
  // roll back if someone else bought the last item in the meantime.
  const latest = '(SELECT id FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1)';
  const stmts = [env.DB.prepare('INSERT INTO orders (user_id, total_cents, shipping_name, shipping_address) VALUES (?,?,?,?)').bind(user.id, total, shippingName, shippingAddress)];
  for (const p of rows) {
    const qty = wanted.get(p.id);
    stmts.push(env.DB.prepare(`INSERT INTO order_items (order_id, product_id, name, unit_price_cents, quantity) VALUES (${latest},?,?,?,?)`).bind(user.id, p.id, p.name, p.price_cents, qty));
    stmts.push(env.DB.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').bind(qty, p.id));
  }
  try { await env.DB.batch(stmts); }
  catch { return fail(409, 'Someone just bought the last of an item in your cart. Review your cart and try again.'); }
  const order = await env.DB.prepare('SELECT id, total_cents, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1').bind(user.id).first();
  return json(order, 201);
}

async function listOrders(env, user) {
  const { results: orders } = await env.DB.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC').bind(user.id).all();
  const { results: items } = await env.DB.prepare(
    `SELECT i.order_id, i.product_id AS productId, i.name, i.unit_price_cents AS unitPriceCents, i.quantity, p.image, p.shape, p.color
     FROM order_items i LEFT JOIN products p ON p.id = i.product_id
     WHERE i.order_id IN (SELECT id FROM orders WHERE user_id = ?) ORDER BY i.id`).bind(user.id).all();
  return json(orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id).map(({ order_id, ...rest }) => rest) })));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
    try {
      if (parts[0] !== 'api') return env.ASSETS.fetch(req);
      if (!env.JWT_SECRET) return fail(500, 'Server is missing its JWT_SECRET.');
      const [, area, rest] = parts;
      if (area === 'products' && req.method === 'GET') return await products(req, env, url, rest);
      if (area === 'auth') {
        const isPost = req.method === 'POST', isGet = req.method === 'GET';
        if ((rest === 'me' && isGet) || (['register', 'login', 'logout'].includes(rest) && isPost)) return await auth(req, env, rest);
      }
      if (area === 'orders') {
        const user = await currentUser(req, env);
        if (!user) return fail(401, 'Please log in to continue.');
        if (req.method === 'POST') return await placeOrder(req, env, user);
        if (req.method === 'GET') return await listOrders(env, user);
      }
      return fail(404, 'Not found.');
    } catch (e) {
      console.error(e);
      return fail(500, 'Something went wrong on our side. Try again.');
    }
  }
};
