/* ============================================================
   STAYSEE PIZZA · Компоненты и рендер
   ------------------------------------------------------------
   Всё, что генерируется из данных: карточки, табы, модалка,
   умный выбор, отзывы, корзина (drawer), подстановка CONFIG.

   ВАЖНО: данные меню берутся из js/data/, настройки из config.js.
   Здесь только разметка и поведение.
   ============================================================ */

"use strict";

/* ---------- Утилиты ---------- */

const fmtPrice = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0")} ₽`;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const catLabel = (id) => (CATEGORIES.find(c => c.id === id) || {}).label || id;
const findPizza = (name) => PIZZAS.find(p => p.name === name);

const escapeAttr = (s) => String(s).replace(/[<>&"']/g,
  c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]));

/**
 * Обёртка «фото + заглушка»: реальный файл из assets/photos/ перекрывает
 * вектор; если файла нет — onerror убирает <img>, остаётся SVG-заглушка.
 */
function visualHTML(pizza, variant = "card") {
  const ph = PIZZA_VISUAL.render(pizza, variant);
  const src = CONFIG.photosDir + (pizza.image || "");
  const alt = `${pizza.name} — ${CONFIG.BRAND_NAME}, ${CONFIG.ADDRESS_SHORT}`;
  return `<div class="card-visual">
    <div class="card-visual__ph">${ph}</div>
    <img src="${src}" alt="${escapeAttr(alt)}" loading="lazy" decoding="async" onerror="this.remove()">
  </div>`;
}

function badgesHTML(pizza) {
  const b = [];
  if (pizza.category === "new") b.push(`<span class="badge badge--new">New</span>`);
  if ((pizza.tags || []).includes("vegan")) b.push(`<span class="badge badge--vegan">Vegan</span>`);
  return b.length ? `<div class="card-badges">${b.join("")}</div>` : "";
}

/**
 * Слот контрола количества. Содержимое подставляет syncCardControls():
 * либо кнопка «В корзину», либо контрол «− 1 +», если позиция уже в корзине.
 * Отдельный div нужен, чтобы обновлять его без перерисовки всей карточки.
 */
function controlsSlotHTML(pizza) {
  return `<div class="card-controls" data-controls="${escapeAttr(pizza.name)}"></div>`;
}

function addBtnHTML(pizza) {
  return `<button class="card-order" type="button" data-add="${escapeAttr(pizza.name)}"
            aria-label="Добавить «${escapeAttr(pizza.name)}» в корзину">В корзину</button>`;
}

function qtyControlHTML(pizza, qty) {
  const n = escapeAttr(pizza.name);
  return `<div class="qty" role="group" aria-label="Количество: ${escapeAttr(pizza.name)}">
    <button class="qty__btn" type="button" data-dec="${n}" aria-label="Убрать одну">−</button>
    <span class="qty__num" aria-live="polite">${qty}</span>
    <button class="qty__btn qty__btn--plus" type="button" data-inc="${n}" aria-label="Добавить ещё одну">+</button>
  </div>`;
}

/* ---------- Карточка пиццы ---------- */

function pizzaCardHTML(pizza) {
  const weight = pizza.weight ? `${pizza.weight} г` : "";
  return `
  <article class="pizza-card" data-id="${escapeAttr(pizza.name)}" tabindex="0" role="button"
           aria-label="${escapeAttr(pizza.name)}, ${fmtPrice(pizza.price)} — показать состав и добавить в корзину">
    ${badgesHTML(pizza)}
    ${visualHTML(pizza)}
    <div class="card-body">
      <div class="card-top">
        <h3 class="card-name">${pizza.name}</h3>
        ${weight ? `<span class="card-weight">${weight}</span>` : ""}
      </div>
      <p class="card-desc">${pizza.description}</p>
      <div class="card-foot">
        <span class="card-price">${fmtPrice(pizza.price)}</span>
        ${controlsSlotHTML(pizza)}
      </div>
    </div>
  </article>`;
}

/* ---------- Меню + табы ---------- */

function renderTabs(active = "all") {
  const wrap = $("#categoryTabs");
  if (!wrap) return;
  wrap.innerHTML = CATEGORIES.map(c => {
    const count = c.id === "all"
      ? PIZZAS.length
      : PIZZAS.filter(p => p.category === c.id).length;
    return `<button class="tab ${c.id === active ? "is-active" : ""}" type="button" role="tab"
              aria-selected="${c.id === active}" data-cat="${c.id}">
      ${c.label}<span class="tab__count">${count}</span>
    </button>`;
  }).join("");
}

function renderMenu(cat = "all") {
  const grid = $("#menuGrid");
  if (!grid) return;
  const list = cat === "all" ? PIZZAS : PIZZAS.filter(p => p.category === cat);
  grid.innerHTML = list.map(pizzaCardHTML).join("");
  syncCardControls();
  observeReveals(grid);
}

/* ---------- Синхронизация контролов «В корзину» / «− N +» ---------- */

function syncCardControls() {
  $$("[data-controls]").forEach(slot => {
    const pizza = findPizza(slot.dataset.controls);
    if (!pizza) return;
    const qty = Cart.getQty(pizza.name);
    const html = qty > 0 ? qtyControlHTML(pizza, qty) : addBtnHTML(pizza);
    if (slot.dataset.rendered !== html) {
      slot.innerHTML = html;
      slot.dataset.rendered = html;
    }
  });
}

/* ---------- Модалка карточки ---------- */

const Modal = (() => {
  let current = null;

  function open(pizza) {
    current = pizza;
    const m = $("#pizzaModal");
    if (!m) return;
    $("#modalVisual").innerHTML = visualHTML(pizza, "modal");
    $("#modalCat").textContent = catLabel(pizza.category);
    $("#modalTitle").textContent = pizza.name;
    $("#modalDesc").textContent = pizza.description;
    $("#modalPrice").innerHTML = fmtPrice(pizza.price).replace(" ₽", " <span>₽</span>");
    $("#modalWeight").textContent = pizza.weight ? `${pizza.weight} г` : "";
    $("#modalControls").innerHTML =
      `<div data-controls="${escapeAttr(pizza.name)}" class="modal__controls-inner"></div>
       <a class="btn btn--ghost" href="${CONFIG.phoneHref}">Позвонить</a>`;
    syncCardControls();
    m.hidden = false;
    document.body.classList.add("is-locked");
  }

  function close() {
    const m = $("#pizzaModal");
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("is-locked");
    current = null;
  }

  function isOpen() {
    const m = $("#pizzaModal");
    return !!m && !m.hidden;
  }

  // Открытие по клику на карточку (кроме контролов корзины) и с клавиатуры
  function bindDelegation() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-add],[data-inc],[data-dec],[data-remove]")) return;
      const card = e.target.closest(".pizza-card");
      if (card) {
        const pizza = findPizza(card.dataset.id);
        if (pizza) open(pizza);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const card = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest(".pizza-card") : null;
      if (card) {
        const pizza = findPizza(card.dataset.id);
        if (pizza) open(pizza);
      }
    });

    $$("[data-close-modal]").forEach(btn => btn.addEventListener("click", close));
  }

  return { open, close, isOpen, bindDelegation, getCurrent: () => current };
})();

/* ---------- Корзина: drawer ---------- */

const CartDrawer = (() => {

  function itemHTML(it) {
    const ph = PIZZA_VISUAL.render({ name: it.name, category: "red", tags: ["cheese"] }, "card");
    const src = CONFIG.photosDir + it.image;
    return `
    <li class="cart-item" data-id="${escapeAttr(it.name)}">
      <div class="cart-item__visual">
        <div class="cart-item__ph">${ph}</div>
        ${it.image ? `<img src="${src}" alt="${escapeAttr(it.name)}" loading="lazy" onerror="this.remove()">` : ""}
      </div>
      <div class="cart-item__body">
        <p class="cart-item__name">${it.name}</p>
        <p class="cart-item__meta">${fmtPrice(it.price)}${it.weight ? ` · ${it.weight} г` : ""}</p>
        <div class="cart-item__row">
          ${qtyControlHTML(it, it.qty)}
          <span class="cart-item__sum">${fmtPrice(it.price * it.qty)}</span>
          <button class="cart-item__del" type="button" data-remove="${escapeAttr(it.name)}"
                  aria-label="Удалить ${escapeAttr(it.name)} из корзины">Удалить</button>
        </div>
      </div>
    </li>`;
  }

  function render() {
    const list = $("#cartList");
    const foot = $("#cartFoot");
    const empty = $("#cartEmpty");
    if (!list) return;

    const items = Cart.getItems();

    if (!items.length) {
      if (empty) empty.hidden = false;
      if (foot) foot.hidden = true;
      list.innerHTML = "";
      return;
    }

    if (empty) empty.hidden = true;
    if (foot) foot.hidden = false;
    list.innerHTML = items.map(itemHTML).join("");

    const sum = Cart.getTotal();
    const sumEl = $("#cartSum");
    if (sumEl) sumEl.textContent = fmtPrice(sum);

    // Подсказка по минимальной сумме доставки (если зона уже выбрана)
    if (typeof Checkout !== "undefined") Checkout.renderDeliveryHint();
  }

  function open() {
    const d = $("#cartDrawer");
    if (!d) return;
    render();
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add("is-open"));
    document.body.classList.add("is-locked");
    const closeBtn = $("#cartClose");
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    const d = $("#cartDrawer");
    if (!d) return;
    d.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      if (!d.classList.contains("is-open")) d.hidden = true;
    }, 320);
  }

  function isOpen() {
    const d = $("#cartDrawer");
    return !!d && !d.hidden;
  }

  function init() {
    $$("[data-close-cart]").forEach(b => b.addEventListener("click", close));
    const openBtn = $("#cartBtn");
    if (openBtn) openBtn.addEventListener("click", open);

    const goCheckout = $("#cartCheckoutBtn");
    if (goCheckout) goCheckout.addEventListener("click", () => {
      close();
      setTimeout(() => Checkout.open(), 200);
    });

    const clearBtn = $("#cartClearBtn");
    if (clearBtn) clearBtn.addEventListener("click", () => {
      if (confirm("Очистить корзину?")) Cart.clear();
    });
  }

  return { open, close, isOpen, render, init };
})();

/* ---------- Счётчик корзины в шапке ---------- */

function updateCartBadge() {
  const count = Cart.getCount();
  const badge = $("#cartCount");
  if (badge) {
    badge.textContent = count;
    badge.classList.toggle("is-empty", count === 0);
  }
  const total = $("#cartTotalHeader");
  if (total) {
    total.textContent = fmtPrice(Cart.getTotal());
    total.hidden = count === 0;
  }
  // Обновляем мобильный счётчик в нижней панели
  const mobileTotal = document.getElementById("mobileCartTotal");
  if (mobileTotal) mobileTotal.textContent = fmtPrice(Cart.getTotal());
  syncCardControls();
  CartDrawer.render();
}

/* ---------- Умный выбор ---------- */

const Picker = (() => {
  let active = null;

  function renderOptions() {
    const wrap = $("#pickerOptions");
    if (!wrap) return;
    wrap.innerHTML = PICKER_OPTIONS.map(o => `
      <button class="picker-option" type="button" data-tag="${o.tag}" aria-pressed="false">
        <span class="emoji" aria-hidden="true">${o.emoji}</span>${o.label}
      </button>`).join("");

    wrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".picker-option");
      if (!btn) return;
      const tag = btn.dataset.tag;
      active = active === tag ? null : tag;
      $$(".picker-option", wrap).forEach(b => {
        const on = b.dataset.tag === active;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      showResults();
    });
  }

  function showResults() {
    const box = $("#pickerResults");
    if (!box) return;

    if (!active) { box.innerHTML = ""; return; }

    const found = PIZZAS.filter(p => (p.tags || []).includes(active));
    const opt = PICKER_OPTIONS.find(o => o.tag === active);

    if (!found.length) {
      box.innerHTML = `<div class="picker__empty">Сейчас в меню нет пиццы «${opt.label.toLowerCase()}» — позвоните, подскажем, что попробовать.</div>`;
      return;
    }

    box.innerHTML = `
      <div class="picker__hint">
        <span>Нашёл <b>${found.length}</b> ${plural(found.length, "вариант", "варианта", "вариантов")} по настроению «${opt.label}»:</span>
      </div>
      <div class="grid">${found.map(pizzaCardHTML).join("")}</div>`;

    syncCardControls();
    observeReveals(box);
  }

  return { renderOptions };
})();

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

/* ---------- Отзывы ---------- */

function starsHTML(n) {
  if (!n) return "";
  const full = "★".repeat(n);
  return `<span class="review-card__stars" aria-label="Оценка ${n} из 5">${full}</span>`;
}

function renderReviews() {
  const grid = $("#reviewsGrid");
  if (!grid) return;

  const all = [
    ...(REVIEWS_2GIS || []),
    ...(YANDEX_REVIEWS || []),
  ];

  grid.innerHTML = all.map(r => `
    <article class="review-card">
      ${starsHTML(r.rating)}
      <p class="review-card__text">«${r.text}»</p>
      <div class="review-card__author">
        <span class="review-card__name">${r.name}</span>
        <span class="review-card__src">${r.source}${r.date ? " · " + r.date : ""}</span>
      </div>
    </article>`).join("");

  // Счётчик отзывов в шапке секции
  const cnt = $("#yandexReviewsCount");
  if (cnt) cnt.textContent = (YANDEX_REVIEWS || []).length
    ? String(YANDEX_REVIEWS.length)
    : "";
}

/* ---------- Подстановка данных из CONFIG ---------- */

function applyConfigLinks(root = document) {
  $$("[data-order-link]", root).forEach(a => { a.href = CONFIG.RESTIK_DELIVERY_URL; });
  $$("[data-phone-link]", root).forEach(a => { a.href = CONFIG.PHONE_HREF; });
  $$("[data-vk-link]", root).forEach(a => { a.href = CONFIG.VK_URL; });
  $$("[data-yandex-link]", root).forEach(a => { a.href = CONFIG.YANDEX_EDA_URL; });
  $$("[data-yandex-maps-link]", root).forEach(a => { a.href = CONFIG.YANDEX_MAPS_URL; });
  $$("[data-yandex-maps-reviews-link]", root).forEach(a => { a.href = CONFIG.YANDEX_MAPS_REVIEWS_URL; });
  $$("[data-2gis-link]", root).forEach(a => { a.href = CONFIG.TWOGIS_URL; });
  $$("[data-brand]", root).forEach(el => { el.textContent = CONFIG.BRAND_NAME; });
}

function applyConfig() {
  applyConfigLinks(document);

  $$("[data-phone-display]").forEach(el => { el.textContent = CONFIG.PHONE; });

  $$("[data-rating-value]").forEach(el => { el.textContent = CONFIG.RATING.value; });
  $$("[data-rating-source]").forEach(el => { el.textContent = CONFIG.RATING.source; });
  $$("[data-rating-votes]").forEach(el => { el.textContent = CONFIG.RATING.votesText; });

  // Рейтинг Яндекс.Карт — данные в CONFIG.YANDEX_RATING (обновляются вручную)
  $$("[data-yandex-rating-value]").forEach(el => { el.textContent = CONFIG.YANDEX_RATING.value; });
  $$("[data-yandex-rating-source]").forEach(el => { el.textContent = CONFIG.YANDEX_RATING.source; });
  $$("[data-yandex-rating-votes]").forEach(el => { el.textContent = CONFIG.YANDEX_RATING.votesText; });

  $$("[data-address]").forEach(el => { el.textContent = CONFIG.ADDRESS; });
  $$("[data-address-short]").forEach(el => { el.textContent = CONFIG.ADDRESS_SHORT; });

  $$("[data-hours]").forEach(el => {
    el.textContent = `${CONFIG.WORKING_HOURS.label}, ${CONFIG.WORKING_HOURS.open}–${CONFIG.WORKING_HOURS.close}`;
  });
  $$("[data-delivery-hours]").forEach(el => {
    el.textContent = `Доставка: ${CONFIG.DELIVERY_HOURS.open}–${CONFIG.DELIVERY_HOURS.close}`;
  });
}

/* ---------- Появление при скролле ---------- */

let revealObserver = null;

function observeReveals(root = document) {
  if (!("IntersectionObserver" in window)) {
    $$(".reveal", root).forEach(el => el.classList.add("is-visible"));
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add("is-visible");
          revealObserver.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  }
  $$(".reveal", root).forEach(el => {
    if (!el.classList.contains("is-visible")) revealObserver.observe(el);
  });
}
