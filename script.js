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
    toast: document.querySelector('#toast'),
    toastTitle: document.querySelector('#toast-title'),
    toastMessage: document.querySelector('#toast-message'),
    toastClose: document.querySelector('#toast-close'),
  };

  const CART_STORAGE_KEY = 'stmj-cart-items';
  let toastTimer;
  let resetCategoryButton;

  function readCart() {
    try {
      const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '{}');
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
      return Object.fromEntries(Object.entries(stored).filter(([name, quantity]) =>
        typeof name === 'string' && Number.isInteger(quantity) && quantity > 0
      ));
    } catch {
      return {};
    }
  }

  let cart = readCart();

  function getCartCount() {
    return Object.values(cart).reduce((total, quantity) => total + quantity, 0);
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
    const entries = Object.entries(cart);

    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'cart-empty';
      empty.textContent = 'Keranjang masih kosong. Pilih menu favorit Anda.';
      elements.cartItems.append(empty);
    } else {
      entries.forEach(([name, quantity]) => {
        const row = document.createElement('article');
        row.className = 'cart-item';
        const title = document.createElement('h3');
        title.textContent = name;
        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';

        const decrease = document.createElement('button');
        decrease.type = 'button';
        decrease.className = 'quantity-button';
        decrease.dataset.cartAction = 'decrease';
        decrease.dataset.name = name;
        decrease.setAttribute('aria-label', `Kurangi ${name}`);
        decrease.textContent = '−';

        const amount = document.createElement('span');
        amount.textContent = quantity;
        amount.setAttribute('aria-label', `${quantity} item`);

        const increase = document.createElement('button');
        increase.type = 'button';
        increase.className = 'quantity-button';
        increase.dataset.cartAction = 'increase';
        increase.dataset.name = name;
        increase.setAttribute('aria-label', `Tambah ${name}`);
        increase.textContent = '+';

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'cart-remove';
        remove.dataset.cartAction = 'remove';
        remove.dataset.name = name;
        remove.textContent = 'Hapus';

        controls.append(decrease, amount, increase, remove);
        row.append(title, controls);
        elements.cartItems.append(row);
      });
    }

    const count = getCartCount();
    if (elements.cartSummary) elements.cartSummary.textContent = `${count} item${count === 1 ? '' : ''}`;
    if (elements.cartClear) elements.cartClear.hidden = count === 0;
  }

  function changeCartItem(name, action) {
    if (!name || !cart[name]) return;
    if (action === 'remove' || (action === 'decrease' && cart[name] === 1)) {
      delete cart[name];
    } else if (action === 'decrease') {
      cart[name]--;
    } else if (action === 'increase') {
      cart[name]++;
    }
    renderCartCount();
    renderCartItems();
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
      if (button) changeCartItem(button.dataset.name, button.dataset.cartAction);
    });
    elements.cartClear?.addEventListener('click', () => {
      cart = {};
      renderCartCount();
      renderCartItems();
    });
    document.querySelectorAll('[data-add-to-cart]').forEach(button => {
      button.textContent = 'Tambah ke Keranjang';
      button.addEventListener('click', () => {
        const name = button.dataset.name || 'Minuman';
        cart[name] = (cart[name] || 0) + 1;
        renderCartCount();
        renderCartItems();
        showToast(name);
      });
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
