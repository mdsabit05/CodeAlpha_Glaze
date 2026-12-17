const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, setCookie, optionalAuth } = require('../middleware');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name) return res.status(400).json({ error: 'Enter your name.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const hash = await bcrypt.hash(password, 10);
    let user;
    try {
      const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)').run(name, email, hash);
      user = { id: Number(r.lastInsertRowid), name, email };
    } catch (e) {
      if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: 'An account with that email already exists. Try logging in.' });
      throw e;
    }
    setCookie(res, sign(user));
    res.status(201).json({ user });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!u || !(await bcrypt.compare(password, u.password_hash))) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    const user = { id: u.id, name: u.name, email: u.email };
    setCookie(res, sign(user));
    res.json({ user });
  } catch (e) { next(e); }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

router.get('/me', optionalAuth, (req, res) => {
  res.json({ user: req.user ? { id: req.user.id, name: req.user.name, email: req.user.email } : null });
});

module.exports = router;
