/* Shared helpers: API, cart (localStorage), header, product illustrations. */
const $ = (sel, root = document) => root.querySelector(sel);
const money = (paise) => 'Rs ' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: res.status });
  return data;
}

/* ---- cart: [{ productId, quantity }] ---- */
const Cart = {
  get() { try { return JSON.parse(localStorage.getItem('cart')) || []; } catch { return []; } },
  save(items) { localStorage.setItem('cart', JSON.stringify(items)); renderCartCount(); },
  add(productId, quantity = 1) {
    const items = this.get();
    const found = items.find((i) => i.productId === productId);
    if (found) found.quantity = Math.min(99, found.quantity + quantity);
    else items.push({ productId, quantity });
    this.save(items);
  },
  set(productId, quantity) {
    const items = this.get().filter((i) => i.productId !== productId || quantity > 0);
    const found = items.find((i) => i.productId === productId);
    if (found) found.quantity = Math.min(99, quantity);
    this.save(items);
  },
  clear() { this.save([]); },
  count() { return this.get().reduce((n, i) => n + i.quantity, 0); }
};

/* ---- wishlist: [productId], kept in this browser ---- */
const Wishlist = {
  get() { try { return JSON.parse(localStorage.getItem('wishlist')) || []; } catch { return []; } },
  has(id) { return this.get().includes(id); },
  toggle(id) {
    const list = this.get();
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    localStorage.setItem('wishlist', JSON.stringify(next));
    renderWishCount();
    return next.includes(id);
  }
};
const HEART = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.4 5 6.6 5c2 0 3.5 1.1 5.4 3 1.9-1.9 3.4-3 5.4-3 3.2 0 5.1 3 3.9 6.3-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
function heartBtn(id, name) {
  const on = Wishlist.has(id);
  return `<button type="button" class="heart" data-wish="${id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(name)} ${on ? 'from' : 'to'} wishlist">${HEART}</button>`;
}
function toast(text) {
  let t = $('#toast');
  if (!t) { document.body.insertAdjacentHTML('beforeend', '<div id="toast" class="toast" role="status"></div>'); t = $('#toast'); }
  t.textContent = text; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200);
}
// Shared click handling for heart buttons anywhere on a page.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-wish]'); if (!b) return;
  e.preventDefault();
  const on = Wishlist.toggle(+b.dataset.wish);
  b.setAttribute('aria-pressed', on);
  toast(on ? 'Saved to your wishlist' : 'Removed from your wishlist');
  document.dispatchEvent(new CustomEvent('wishlist-changed'));
});

/* ---- product illustration, drawn from shape + glaze colour ---- */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v : 255 - v) * amt)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map((v) => v.toString(16).padStart(2, '0')).join('');
}
function art(shape, color, label = '') {
  if (shape && typeof shape === 'object') {
    const p = shape;
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`;
    return art(p.shape, p.color, p.name);
  }
  const dark = shade(color, -0.25), light = shade(color, 0.3);
  const shadow = '<ellipse cx="100" cy="176" rx="62" ry="6" fill="#16202e" opacity=".12"/>';
  const shapes = {
    mug: `${shadow}<path d="M138 74h14a20 20 0 0 1 0 52h-14" fill="none" stroke="${dark}" stroke-width="9" stroke-linecap="round"/>
      <path d="M52 56h92v82a30 30 0 0 1-30 30H82a30 30 0 0 1-30-30z" fill="${color}"/>
      <path d="M52 56h92v12H52z" fill="${dark}"/><path d="M66 80v54" stroke="${light}" stroke-width="6" stroke-linecap="round" opacity=".55"/>`,
    bowl: `${shadow}<path d="M26 82h148a74 74 0 0 1-148 0z" fill="${color}"/><ellipse cx="100" cy="82" rx="74" ry="11" fill="${dark}"/>
      <path d="M72 168h56l-4 8H76z" fill="${dark}"/><path d="M44 100c6 22 20 36 38 44" stroke="${light}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".5"/>`,
    vase: `${shadow}<path d="M84 26h32v34c0 14 38 28 38 70 0 28-18 46-54 46s-54-18-54-46c0-42 38-56 38-70z" fill="${color}"/>
      <ellipse cx="100" cy="26" rx="16" ry="4.5" fill="${dark}"/><path d="M60 126c0 18 6 30 18 38" stroke="${light}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".5"/>`,
    plate: `${shadow}<ellipse cx="100" cy="112" rx="84" ry="30" fill="${color}"/><ellipse cx="100" cy="108" rx="84" ry="30" fill="${color}"/>
      <ellipse cx="100" cy="108" rx="62" ry="20" fill="${dark}" opacity=".55"/><ellipse cx="100" cy="106" rx="56" ry="17" fill="${color}"/>`,
    planter: `${shadow}<path d="M100 98c-26-6-40-30-34-52 22 4 36 22 34 52z" fill="#4c7a3c"/><path d="M100 98c22-10 36-34 24-56-20 8-30 28-24 56z" fill="#3d6630"/>
      <path d="M46 98h108l-12 70H58z" fill="${color}"/><rect x="40" y="90" width="120" height="16" rx="3" fill="${dark}"/>`
  };
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(label)}">${shapes[shape] || shapes.bowl}</svg>`;
}

/* ---- header / footer ---- */
function renderWishCount() {
  const el = $('#wish-count'); if (!el) return;
  const n = Wishlist.get().length;
  el.textContent = n; el.dataset.empty = n === 0;
}
function renderCartCount() {
  const el = $('#cart-count');
  if (!el) return;
  const n = Cart.count();
  el.textContent = n;
  el.dataset.empty = n === 0;
}

async function renderHeader() {
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="announce">Free shipping on every order. Each piece is made in small batches.</div>
    <header class="site-header"><div class="wrap bar">
      <nav class="nav-left" aria-label="Main">
        <a href="/">Shop</a>
        <a href="/#range">The range</a>
        <a href="/orders.html">Orders</a>
      </nav>
      <a class="logo" href="/">Glaze<span>.</span></a>
      <div class="nav-right">
        <span id="auth-nav"></span>
        <a class="icon-btn" href="/wishlist.html" aria-label="Wishlist">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.4 5 6.6 5c2 0 3.5 1.1 5.4 3 1.9-1.9 3.4-3 5.4-3 3.2 0 5.1 3 3.9 6.3-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>
          <span class="badge num" id="wish-count" data-empty="true">0</span>
        </a>
        <a class="icon-btn" href="/cart.html" aria-label="Cart">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          <span class="badge num" id="cart-count" data-empty="true">0</span>
        </a>
      </div>
    </div></header>`);
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="site-footer"><div class="wrap">
      <div class="foot">
        <div><a class="logo" href="/">Glaze<span>.</span></a><p>Tableware thrown by hand, glazed with food-safe colour and fired in small batches.</p></div>
        <div><h4>Shop</h4><ul><li><a href="/">All products</a></li><li><a href="/wishlist.html">Wishlist</a></li><li><a href="/cart.html">Cart</a></li></ul></div>
        <div><h4>Account</h4><ul><li><a href="/login.html">Log in</a></li><li><a href="/login.html?mode=register">Create account</a></li><li><a href="/orders.html">Your orders</a></li></ul></div>
        <div><h4>Care</h4><ul><li>Dishwasher safe</li><li>Microwave safe</li><li>Food-safe glazes</li></ul></div>
      </div>
      <div class="legal"><span>&copy; Glaze Ceramics. A demo store: no real payments are taken.</span><span>Photos from <a href="https://unsplash.com">Unsplash</a></span></div>
    </div></footer>`);
  renderCartCount(); renderWishCount();
  let user = null;
  try { user = (await api('/auth/me')).user; } catch {}
  window.currentUser = user;
  $('#auth-nav').innerHTML = user
    ? `<span class="hello">Hi, ${esc(user.name.split(' ')[0])}</span> <button type="button" class="pill" id="logout">Log out</button>`
    : '<a class="pill" href="/login.html">Log in</a>';
  const out = $('#logout');
  if (out) out.onclick = async () => { await api('/auth/logout', { method: 'POST' }); location.href = '/'; };
  document.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
}
document.addEventListener('DOMContentLoaded', renderHeader);
