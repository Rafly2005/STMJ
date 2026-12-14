(() => {
  'use strict';

  const cards = [...document.querySelectorAll('.product-card')];
  const byId = new Map(cards.map(card => [card.dataset.product, card]));
  const el = {
    search: document.querySelector('#product-search'), status: document.querySelector('#search-status'),
    section: document.querySelector('#produk'), categories: [...document.querySelectorAll('.category-card')],
    count: document.querySelector('.cart-count'), cartLink: document.querySelector('.cart-link'),
    cartDialog: document.querySelector('#cart-dialog'), cartItems: document.querySelector('#cart-items'),
    summary: document.querySelector('#cart-summary'), clear: document.querySelector('#cart-clear'),
    close: document.querySelector('#cart-close'), checkout: document.querySelector('#checkout-whatsapp'),
    customization: document.querySelector('#customization-dialog'), form: document.querySelector('#customization-form'),
    options: document.querySelector('#customization-options'), title: document.querySelector('#customization-title'),
    toast: document.querySelector('#toast'), toastMessage: document.querySelector('#toast-message'),
    toastClose: document.querySelector('#toast-close'),
  };
  const WHATSAPP = '6281259030214';
  // Isi nilai price setelah harga resmi dikonfirmasi. Biaya opsi tambahan juga default 0.
  const PRICES = Object.fromEntries(cards.map(card => [card.dataset.product, null]));
  const OPTION_COSTS = { 'indomie:telur': 0, 'indomie:double': 0 };
  const OPTIONS = {
    'indomie': { type: 'checkbox', label: 'Pilihan', values: [['goreng', 'Goreng', 'radio'], ['kuah', 'Kuah', 'radio'], ['telur', 'Tambah telur'], ['double', 'Double mie'], ['tanpa-sayur', 'Tanpa sayur']] },
    'roti-panggang': { type: 'radio', label: 'Isian', values: [['cokelat', 'Cokelat'], ['keju', 'Keju'], ['cokelat-keju', 'Cokelat keju']] },
  };
  const money = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
  let cart = readCart();
  let pending = null;
  let toastTimer;
  let activeCategory = '';

  function readCart() {
    try {
      const old = JSON.parse(localStorage.getItem('stmj-cart-items') || '{}');
      const next = {};
      if (!old || typeof old !== 'object' || Array.isArray(old)) return next;
      Object.values(old).forEach(item => {
        if (!item || !byId.has(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1) return;
        const card = byId.get(item.productId);
        const config = OPTIONS[item.productId];
        const selections = Array.isArray(item.selections) ? item.selections.filter(value => config?.values.some(option => option[0] === value)) : [];
        const key = `${item.productId}:${selections.slice().sort().join(',')}`;
        next[key] = makeItem(card, selections, item.quantity);
      });
      return next;
    } catch { return {}; }
  }

  function makeItem(card, selections = [], quantity = 1) {
    const productId = card.dataset.product;
    const unitPrice = PRICES[productId];
    const addOn = selections.reduce((sum, value) => sum + (OPTION_COSTS[`${productId}:${value}`] || 0), 0);
    const key = `${productId}:${selections.slice().sort().join(',')}`;
    return { id: key, productId, name: card.querySelector('h3').textContent.trim(), selections, unitPrice: Number.isFinite(unitPrice) ? unitPrice + addOn : null, quantity };
  }

  function persist() {
    try { localStorage.setItem('stmj-cart-items', JSON.stringify(cart)); } catch { /* storage opsional */ }
  }
  function count() { return Object.values(cart).reduce((sum, item) => sum + item.quantity, 0); }
  function message() {
    const lines = ['PESANAN STMJ CORNER', ''];
    Object.values(cart).forEach((item, index) => {
      const subtotal = item.unitPrice === null ? 'Harga belum diatur' : money(item.unitPrice * item.quantity);
      lines.push(`${index + 1}. ${item.name}`);
      if (item.selections.length) lines.push(`   - Pilihan: ${item.selections.map(labelFor).join(', ')}`);
      lines.push(`   - Jumlah: ${item.quantity}`, `   - Harga satuan: ${item.unitPrice === null ? 'Harga belum diatur' : money(item.unitPrice)}`, `   - Subtotal: ${subtotal}`, '');
    });
    const total = Object.values(cart).reduce((sum, item) => sum + (item.unitPrice === null ? 0 : item.unitPrice * item.quantity), 0);
    lines.push('------------------------------', `TOTAL: ${money(total)}`);
    return lines.join('\n');
  }
  function renderCart() {
    persist();
    el.count.textContent = count();
    el.cartLink.setAttribute('aria-label', `Keranjang, ${count()} item`);
    el.cartItems.replaceChildren();
    const items = Object.values(cart);
    if (!items.length) {
      const empty = document.createElement('p'); empty.className = 'cart-empty'; empty.textContent = 'Keranjang masih kosong. Pilih menu favorit Anda.'; el.cartItems.append(empty);
    }
    items.forEach(item => {
      const row = document.createElement('article'); row.className = 'cart-item';
      const details = document.createElement('div'); details.className = 'cart-item-details';
      const title = document.createElement('h3'); title.textContent = item.name; details.append(title);
      if (item.selections.length) { const picks = document.createElement('p'); picks.textContent = item.selections.map(labelFor).join(' · '); details.append(picks); }
      const price = document.createElement('p'); price.className = 'cart-item-price';
      price.textContent = item.unitPrice === null ? `Harga belum diatur · ${item.quantity} item` : `Harga satuan ${money(item.unitPrice)} · Subtotal ${money(item.unitPrice * item.quantity)}`; details.append(price);
      const controls = document.createElement('div'); controls.className = 'cart-item-controls';
      [['decrease', '−'], ['quantity', String(item.quantity)], ['increase', '+'], ['remove', 'Hapus']].forEach(([action, label]) => {
        const button = document.createElement('button'); button.type = 'button'; button.dataset.cartAction = action; button.dataset.id = item.id; button.textContent = label;
        if (action === 'quantity') { button.removeAttribute('data-cart-action'); button.disabled = true; }
        button.className = action === 'remove' ? 'cart-remove' : 'quantity-button'; controls.append(button);
      });
      row.append(details, controls); el.cartItems.append(row);
    });
    const total = items.reduce((sum, item) => sum + (item.unitPrice === null ? 0 : item.unitPrice * item.quantity), 0);
    const hasUnset = items.some(item => item.unitPrice === null);
    el.summary.textContent = `${count()} item · Total ${hasUnset ? 'belum dapat dihitung (ada harga belum diatur)' : money(total)}`;
    el.clear.hidden = !items.length;
    const blocked = !items.length || hasUnset;
    el.checkout.setAttribute('aria-disabled', String(blocked));
    el.checkout.href = blocked ? '#' : `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message())}`;
    el.checkout.title = hasUnset ? 'Atur harga semua menu sebelum checkout.' : '';
  }
  function labelFor(value) {
    for (const config of Object.values(OPTIONS)) { const found = config.values.find(option => option[0] === value); if (found) return found[1]; }
    return value;
  }
  function add(card, selections = []) {
    const item = makeItem(card, selections);
    if (cart[item.id]) cart[item.id].quantity += 1; else cart[item.id] = item;
    renderCart();
    el.toastMessage.textContent = `${item.name} masuk ke keranjang.`; el.toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3000);
  }
  function openCustomize(card) {
    pending = card; const id = card.dataset.product; const config = OPTIONS[id];
    el.title.textContent = card.querySelector('h3').textContent; el.options.replaceChildren();
    config.values.forEach(([value, label, inputType], index) => {
      const wrap = document.createElement('label'); wrap.className = 'customization-option';
      const input = document.createElement('input'); input.type = inputType || config.type; input.name = inputType === 'radio' ? 'indomie-type' : 'menu-option'; input.value = value; input.checked = input.type === 'radio' && index === 0; if (input.type === 'radio' && index === 0) input.required = true;
      const text = document.createElement('span'); text.textContent = label; wrap.append(input, text);
      const cost = OPTION_COSTS[`${id}:${value}`] || 0; if (cost) { const extra = document.createElement('strong'); extra.textContent = `+${money(cost)}`; wrap.append(extra); }
      el.options.append(wrap);
    });
    el.customization.showModal();
  }
  function filter() {
    const term = el.search.value.trim().toLocaleLowerCase('id'); let shown = 0;
    cards.forEach(card => { const visible = (!activeCategory || card.dataset.category === activeCategory) && card.textContent.toLocaleLowerCase('id').includes(term); card.hidden = !visible; if (visible) shown++; });
    el.status.textContent = term ? `${shown} produk ditemukan.` : activeCategory ? `Menampilkan kategori ${activeCategory === 'makanan' ? 'Makanan' : 'Minuman'}.` : '';
  }

  document.querySelector('.search-box').addEventListener('submit', event => { event.preventDefault(); el.section.scrollIntoView({ behavior: 'smooth' }); });
  el.search.addEventListener('input', filter);
  el.categories.forEach(category => category.addEventListener('click', event => {
    event.preventDefault(); activeCategory = category.dataset.category;
    el.categories.forEach(item => { const selected = item === category; item.classList.toggle('selected', selected); item.setAttribute('aria-pressed', String(selected)); });
    el.search.value = ''; filter(); el.section.scrollIntoView({ behavior: 'smooth' });
  }));
  document.querySelectorAll('[data-add-to-cart]').forEach(button => button.addEventListener('click', () => {
    const card = button.closest('.product-card'); if (OPTIONS[card.dataset.product]) openCustomize(card); else add(card);
  }));
  el.form.addEventListener('submit', event => {
    event.preventDefault(); if (!pending) return;
    const selections = [...el.options.querySelectorAll('input:checked')].map(input => input.value);
    add(pending, selections); el.customization.close(); pending = null;
  });
  el.customization.querySelectorAll('[data-customization-close]').forEach(button => button.addEventListener('click', () => el.customization.close()));
  el.customization.addEventListener('close', () => { pending = null; });
  el.cartLink.addEventListener('click', event => { event.preventDefault(); el.cartDialog.showModal(); });
  el.close.addEventListener('click', () => el.cartDialog.close());
  el.cartItems.addEventListener('click', event => {
    const button = event.target.closest('[data-cart-action]'); if (!button) return;
    const item = cart[button.dataset.id]; if (!item) return;
    if (button.dataset.cartAction === 'remove' || (button.dataset.cartAction === 'decrease' && item.quantity === 1)) delete cart[item.id];
    else item.quantity += button.dataset.cartAction === 'increase' ? 1 : -1;
    renderCart();
  });
  el.clear.addEventListener('click', () => { cart = {}; renderCart(); });
  el.checkout.addEventListener('click', event => { if (el.checkout.getAttribute('aria-disabled') === 'true') event.preventDefault(); });
  el.toastClose.addEventListener('click', () => el.toast.classList.remove('show'));
  document.querySelector('.menu-toggle').addEventListener('click', event => {
    const button = event.currentTarget; const open = button.getAttribute('aria-expanded') !== 'true'; button.setAttribute('aria-expanded', String(open)); document.querySelector('.nav-menu').classList.toggle('open', open);
  });
  document.querySelectorAll('.nav-menu a').forEach(link => link.addEventListener('click', () => { document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false'); document.querySelector('.nav-menu').classList.remove('open'); }));
  renderCart();
})();
