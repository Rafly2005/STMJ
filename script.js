(() => {
  'use strict';

  const elements = {
    menuToggle: document.querySelector('.menu-toggle'),
    navMenu: document.querySelector('.nav-menu'),
    searchInput: document.querySelector('#product-search'),
    searchForm: document.querySelector('.search-box'),
    searchButton: document.querySelector('.search-box button'),
    searchStatus: document.querySelector('#search-status'),
    productSection: document.querySelector('#produk'),
    productCards: [...document.querySelectorAll('.product-card')],
    categories: [...document.querySelectorAll('.category-card')],
    cartCount: document.querySelector('.cart-count'),
    cartLink: document.querySelector('.cart-link'),
    cartDialog: document.querySelector('#cart-dialog'),
    cartItems: document.querySelector('#cart-items'),
    cartSummary: document.querySelector('#cart-summary'),
    cartClose: document.querySelector('#cart-close'),
    cartClear: document.querySelector('#cart-clear'),
    customizationDialog: document.querySelector('#customization-dialog'),
    customizationForm: document.querySelector('#customization-form'),
    customizationTitle: document.querySelector('#customization-title'),
    customizationOptions: document.querySelector('#customization-options'),
    customizationSummary: document.querySelector('#customization-summary'),
    checkoutButton: document.querySelector('#checkout-whatsapp'),
    toast: document.querySelector('#toast'),
    toastTitle: document.querySelector('#toast-title'),
    toastMessage: document.querySelector('#toast-message'),
    toastClose: document.querySelector('#toast-close'),
  };

  const CART_STORAGE_KEY = 'stmj-cart-items';
  const WHATSAPP_NUMBER = '6281259030214'; // Nomor toko dalam format internasional tanpa tanda +.
  const CUSTOMIZATION_PRICES = {
    mie: { egg: 3000, noVegetable: 0, doubleNoodle: 5000 },
    minuman: { warm: 0, cold: 1000 },
  };
  const ADDON_LABELS = { egg: 'Pakai Telur', doubleNoodle: 'Double Mie', noVegetable: 'Tanpa Sayur' };
  let toastTimer;
  let resetCategoryButton;

  function readCart() {
    try {
      const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '{}');
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
      const normalized = {};
      Object.entries(stored).forEach(([key, value]) => {
        if (Number.isInteger(value) && value > 0) {
          const card = elements.productCards.find(item => item.querySelector('h3')?.textContent.trim() === key);
          if (!card) return;
          const item = createCartItem(card, [], '');
          item.quantity = value;
          normalized[item.id] = item;
        } else if (value && typeof value === 'object' && Number.isInteger(value.quantity) && value.quantity > 0 && Number.isFinite(value.unitPrice) && value.unitPrice >= 0) {
          normalized[key] = { ...value, id: key, addons: Array.isArray(value.addons) ? value.addons : [] };
        }
      });
      return normalized;
    } catch {
      return {};
    }
  }

  let cart = readCart();

  function getCartCount() {
    return Object.values(cart).reduce((total, item) => total + item.quantity, 0);
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Keranjang tetap bisa dipakai selama halaman terbuka meski storage diblokir.
    }
  }

  function renderCartCount() {
    const count = getCartCount();
    if (elements.cartCount) elements.cartCount.textContent = count;
    elements.cartLink?.setAttribute('aria-label', `Keranjang, ${count} item`);
    saveCart();
  }

  function renderCartItems() {
    if (!elements.cartItems) return;
    elements.cartItems.replaceChildren();
    const entries = Object.values(cart);

    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'cart-empty';
      empty.textContent = 'Keranjang masih kosong. Pilih menu favorit Anda.';
      elements.cartItems.append(empty);
    } else {
      entries.forEach(item => {
        const row = document.createElement('article');
        row.className = 'cart-item';
        const details = document.createElement('div');
        details.className = 'cart-item-details';
        const title = document.createElement('h3');
        title.textContent = item.name;
        details.append(title);
        const selected = [...item.addons.map(addon => addon.price > 0 ? `${addon.label} (+${formatRupiah(addon.price)})` : addon.label), ...(item.variant ? [`Varian: ${item.variant === 'cold' ? 'Dingin' : 'Hangat'}${item.variant === 'cold' ? ` (+${formatRupiah(CUSTOMIZATION_PRICES.minuman.cold)})` : ''}`] : [])];
        if (selected.length) {
          const customization = document.createElement('p');
          customization.textContent = selected.join(' · ');
          details.append(customization);
        }
        const price = document.createElement('p');
        price.className = 'cart-item-price';
        price.textContent = `Harga satuan ${formatRupiah(item.unitPrice)} · Subtotal ${formatRupiah(item.unitPrice * item.quantity)}`;
        details.append(price);
        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';

        const decrease = document.createElement('button');
        decrease.type = 'button';
        decrease.className = 'quantity-button';
        decrease.dataset.cartAction = 'decrease';
        decrease.dataset.id = item.id;
        decrease.setAttribute('aria-label', `Kurangi ${item.name}`);
        decrease.textContent = '−';

        const amount = document.createElement('span');
        amount.textContent = item.quantity;
        amount.setAttribute('aria-label', `${item.quantity} item`);

        const increase = document.createElement('button');
        increase.type = 'button';
        increase.className = 'quantity-button';
        increase.dataset.cartAction = 'increase';
        increase.dataset.id = item.id;
        increase.setAttribute('aria-label', `Tambah ${item.name}`);
        increase.textContent = '+';

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'cart-remove';
        remove.dataset.cartAction = 'remove';
        remove.dataset.id = item.id;
        remove.textContent = 'Hapus';

        controls.append(decrease, amount, increase, remove);
        row.append(details, controls);
        elements.cartItems.append(row);
      });
    }

    const count = getCartCount();
    const total = Object.values(cart).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (elements.cartSummary) elements.cartSummary.textContent = `${count} item · Total ${formatRupiah(total)}`;
    if (elements.cartClear) elements.cartClear.hidden = count === 0;
    if (elements.checkoutButton) {
      const disabled = count === 0 || !WHATSAPP_NUMBER;
      elements.checkoutButton.setAttribute('aria-disabled', String(disabled));
      elements.checkoutButton.href = disabled ? '#' : `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(checkoutMessage())}`;
      elements.checkoutButton.title = WHATSAPP_NUMBER ? '' : 'Nomor WhatsApp toko belum dikonfigurasi.';
    }
  }

  function changeCartItem(id, action) {
    if (!id || !cart[id]) return;
    if (action === 'remove' || (action === 'decrease' && cart[id].quantity === 1)) {
      delete cart[id];
    } else if (action === 'decrease') {
      cart[id].quantity--;
    } else if (action === 'increase') {
      cart[id].quantity++;
    }
    renderCartCount();
    renderCartItems();
  }

  function formatRupiah(amount) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);
  }

  function createCartItem(card, addons = [], variant = '') {
    const productId = card.dataset.product;
    const name = card.querySelector('h3')?.textContent.trim() || 'Menu';
    const rawPrice = card.querySelector('.price')?.textContent.replace(/[^\d]/g, '') || '0';
    const basePrice = Math.max(0, Number(rawPrice) || 0);
    const addonTotal = addons.reduce((sum, addon) => sum + addon.price, 0);
    const variantPrice = variant === 'cold' ? CUSTOMIZATION_PRICES.minuman.cold : 0;
    const config = { addons: addons.map(addon => addon.id).sort(), variant };
    const id = `${productId}:${JSON.stringify(config)}`;
    return { id, productId, name, basePrice, addons, variant, unitPrice: basePrice + addonTotal + variantPrice, quantity: 1 };
  }

  function addCartItem(item) {
    if (cart[item.id]) cart[item.id].quantity++;
    else cart[item.id] = item;
    renderCartCount();
    renderCartItems();
    showToast(item.name);
  }

  let pendingProduct = null;

  function updateCustomizationSummary() {
    if (!pendingProduct || !elements.customizationSummary) return;
    const category = pendingProduct.dataset.category;
    const basePrice = Number(pendingProduct.querySelector('.price')?.textContent.replace(/[^\d]/g, '')) || 0;
    const selectedAddons = [...elements.customizationOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => ({
      id: input.value,
      label: ADDON_LABELS[input.value],
      price: CUSTOMIZATION_PRICES.mie[input.value],
    }));
    const variant = category === 'mie' ? '' : elements.customizationOptions.querySelector('input[name="drink-variant"]:checked')?.value || 'warm';
    const additional = selectedAddons.reduce((sum, addon) => sum + addon.price, 0) + (variant === 'cold' ? CUSTOMIZATION_PRICES.minuman.cold : 0);
    const name = pendingProduct.querySelector('h3')?.textContent.trim() || 'Menu';
    const selectedLabels = selectedAddons.map(addon => addon.price > 0 ? `${addon.label} (+${formatRupiah(addon.price)})` : addon.label);
    if (category !== 'mie') selectedLabels.push(`Varian: ${variant === 'cold' ? 'Dingin' : 'Hangat'}${variant === 'cold' ? ` (+${formatRupiah(CUSTOMIZATION_PRICES.minuman.cold)})` : ''}`);
    elements.customizationSummary.replaceChildren();
    const heading = document.createElement('h3');
    heading.textContent = name;
    const base = document.createElement('p');
    base.textContent = `Harga dasar: ${formatRupiah(basePrice)}`;
    const choices = document.createElement('p');
    choices.textContent = selectedLabels.length ? selectedLabels.join(' · ') : 'Tanpa tambahan';
    const extra = document.createElement('p');
    extra.textContent = `Total tambahan: ${formatRupiah(additional)}`;
    const total = document.createElement('strong');
    total.textContent = `Harga akhir per item: ${formatRupiah(basePrice + additional)}`;
    elements.customizationSummary.append(heading, base, choices, extra, total);
  }

  function openCustomization(card) {
    pendingProduct = card;
    const category = card.dataset.category;
    elements.customizationTitle.textContent = card.querySelector('h3')?.textContent.trim() || 'Kustomisasi Menu';
    elements.customizationOptions.replaceChildren();
    if (category === 'mie') {
      Object.entries(ADDON_LABELS).forEach(([id, label]) => {
        const option = document.createElement('label');
        option.className = 'customization-option';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = id;
        const title = document.createElement('span');
        title.textContent = label;
        option.append(input, title);
        if (CUSTOMIZATION_PRICES.mie[id] > 0) {
          const price = document.createElement('strong');
          price.textContent = `+${formatRupiah(CUSTOMIZATION_PRICES.mie[id])}`;
          option.append(price);
        }
        elements.customizationOptions.append(option);
      });
    } else {
      [['warm', 'Hangat', 0], ['cold', 'Dingin', CUSTOMIZATION_PRICES.minuman.cold]].forEach(([id, label, priceValue], index) => {
        const option = document.createElement('label');
        option.className = 'customization-option';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'drink-variant';
        input.value = id;
        input.checked = index === 0;
        const title = document.createElement('span');
        title.textContent = label;
        const price = document.createElement('strong');
        price.textContent = `+${formatRupiah(priceValue)}`;
        option.append(input, title, price);
        elements.customizationOptions.append(option);
      });
    }
    updateCustomizationSummary();
    elements.customizationDialog.showModal();
  }

  function checkoutMessage() {
    const lines = ['PESANAN STMJ CORNER', ''];
    Object.values(cart).forEach((item, index) => {
      lines.push(`${index + 1}. ${item.name}`);
      lines.push(`   - Harga Dasar: ${formatRupiah(item.basePrice)}`);
      item.addons.forEach(addon => lines.push(addon.price > 0 ? `   - ${addon.label}: ${formatRupiah(addon.price)}` : `   - ${addon.label}`));
      if (item.variant) lines.push(`   - Varian: ${item.variant === 'cold' ? 'Dingin' : 'Hangat'}${item.variant === 'cold' ? ` (+${formatRupiah(CUSTOMIZATION_PRICES.minuman.cold)})` : ''}`);
      lines.push(`   - Harga Satuan: ${formatRupiah(item.unitPrice)}`);
      lines.push(`   - Qty: ${item.quantity}`);
      lines.push(`   - Subtotal: ${formatRupiah(item.unitPrice * item.quantity)}`, '');
    });
    const total = Object.values(cart).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    lines.push('--------------------------------', `TOTAL PESANAN: ${formatRupiah(total)}`);
    return lines.join('\n');
  }

  function setMenuOpen(isOpen) {
    elements.menuToggle?.setAttribute('aria-expanded', String(isOpen));
    elements.menuToggle?.setAttribute('aria-label', isOpen ? 'Tutup menu' : 'Buka menu');
    elements.navMenu?.classList.toggle('open', isOpen);
  }

  function clearCategorySelection() {
    elements.categories.forEach(category => {
      category.classList.remove('selected');
      category.setAttribute('aria-pressed', 'false');
    });
    resetCategoryButton?.remove();
    resetCategoryButton = undefined;
  }

  function showAllProducts() {
    elements.productCards.forEach(card => { card.hidden = false; });
    clearCategorySelection();
    if (elements.searchStatus) elements.searchStatus.textContent = '';
  }

  function filterProducts(query) {
    const term = query.trim().toLocaleLowerCase('id');
    let visibleCount = 0;

    clearCategorySelection();
    elements.productCards.forEach(card => {
      const matches = card.textContent.toLocaleLowerCase('id').includes(term);
      card.hidden = !matches;
      if (matches) visibleCount++;
    });

    if (!elements.searchStatus) return;
    if (!term) {
      elements.searchStatus.textContent = '';
    } else if (visibleCount) {
      elements.searchStatus.textContent = `${visibleCount} produk ditemukan.`;
    } else {
      elements.searchStatus.textContent = 'Produk tidak ditemukan. Coba kata kunci lain.';
    }
  }

  function showCategory(category) {
    const selectedCategory = category.dataset.category;
    const categoryName = category.querySelector('h3')?.textContent || 'produk';
    const productCategories = {
      makanan: ['mie', 'roti', 'snack'],
      minuman: ['stmj', 'sachet'],
    };
    const includedCategories = productCategories[selectedCategory] || [selectedCategory];

    if (elements.searchInput) elements.searchInput.value = '';
    elements.productCards.forEach(card => {
      const productCategory = card.dataset.category || card.dataset.product;
      card.hidden = !includedCategories.includes(productCategory);
    });
    clearCategorySelection();
    category.classList.add('selected');
    category.setAttribute('aria-pressed', 'true');

    if (elements.searchStatus) {
      elements.searchStatus.textContent = `Menampilkan kategori ${categoryName}.`;
      resetCategoryButton = document.createElement('button');
      resetCategoryButton.type = 'button';
      resetCategoryButton.className = 'text-link category-reset';
      resetCategoryButton.textContent = 'Tampilkan semua';
      resetCategoryButton.addEventListener('click', showAllProducts, { once: true });
      elements.searchStatus.append(' ', resetCategoryButton);
    }

    elements.productSection?.scrollIntoView({ behavior: 'smooth' });
  }

  function showToast(productName) {
    if (!elements.toast) return;
    if (elements.toastTitle) elements.toastTitle.textContent = 'Berhasil ditambahkan';
    if (elements.toastMessage) elements.toastMessage.textContent = `${productName} masuk ke keranjang.`;

    elements.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 3200);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    elements.toast?.classList.remove('show');
  }

  function hideUnavailableImage(image) {
    image.hidden = true;
    image.parentElement?.classList.add('image-unavailable');
  }

  function initializeMenu() {
    elements.menuToggle?.addEventListener('click', () => {
      const isOpen = elements.menuToggle.getAttribute('aria-expanded') !== 'true';
      setMenuOpen(isOpen);
    });

    elements.navMenu?.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
  }

  function initializeSearch() {
    if (elements.searchButton) elements.searchButton.textContent = '\u2315';
    elements.searchInput?.addEventListener('input', event => filterProducts(event.target.value));
    elements.searchForm?.addEventListener('submit', event => {
      event.preventDefault();
      elements.productSection?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  function initializeCategories() {
    elements.categories.forEach(category => {
      category.setAttribute('aria-pressed', 'false');
      category.addEventListener('click', event => {
        event.preventDefault();
        showCategory(category);
      });
    });
  }

  function initializeCart() {
    renderCartCount();
    renderCartItems();
    elements.cartLink?.addEventListener('click', event => {
      event.preventDefault();
      elements.cartDialog?.showModal();
    });
    elements.cartClose?.addEventListener('click', () => elements.cartDialog?.close());
    elements.cartDialog?.addEventListener('click', event => {
      if (event.target === elements.cartDialog) elements.cartDialog.close();
    });
    elements.cartItems?.addEventListener('click', event => {
      const button = event.target.closest('[data-cart-action]');
      if (button) changeCartItem(button.dataset.id, button.dataset.cartAction);
    });
    elements.cartClear?.addEventListener('click', () => {
      cart = {};
      renderCartCount();
      renderCartItems();
    });
    document.querySelectorAll('[data-add-to-cart]').forEach(button => {
      button.textContent = 'Tambah ke Keranjang';
      button.addEventListener('click', () => {
        const card = button.closest('.product-card');
        if (!card) return;
        if (['mie', 'stmj', 'sachet'].includes(card.dataset.category)) {
          openCustomization(card);
        } else {
          addCartItem(createCartItem(card));
        }
      });
    });
    elements.customizationOptions?.addEventListener('change', updateCustomizationSummary);
    elements.customizationForm?.addEventListener('submit', event => {
      event.preventDefault();
      if (!pendingProduct) return;
      const isNoodle = pendingProduct.dataset.category === 'mie';
      const addons = isNoodle ? [...elements.customizationOptions.querySelectorAll('input[type="checkbox"]:checked')].map(input => ({
        id: input.value, label: ADDON_LABELS[input.value], price: CUSTOMIZATION_PRICES.mie[input.value],
      })) : [];
      const variant = isNoodle ? '' : elements.customizationOptions.querySelector('input[name="drink-variant"]:checked')?.value || 'warm';
      addCartItem(createCartItem(pendingProduct, addons, variant));
      elements.customizationDialog.close();
      pendingProduct = null;
    });
    elements.customizationDialog?.querySelectorAll('[data-customization-close]').forEach(button => {
      button.addEventListener('click', () => elements.customizationDialog.close());
    });
    elements.customizationDialog?.addEventListener('click', event => {
      if (event.target === elements.customizationDialog) elements.customizationDialog.close();
    });
    elements.customizationDialog?.addEventListener('close', () => { pendingProduct = null; });
    elements.checkoutButton?.addEventListener('click', event => {
      if (!Object.keys(cart).length || !WHATSAPP_NUMBER) event.preventDefault();
    });
    elements.toastClose?.addEventListener('click', hideToast);
  }

  function initializeImageFallbacks() {
    document.querySelectorAll('img').forEach(image => {
      image.addEventListener('error', () => hideUnavailableImage(image), { once: true });
    });
  }

  initializeMenu();
  initializeSearch();
  initializeCategories();
  initializeCart();
  initializeImageFallbacks();
})();
