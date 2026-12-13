/* ============================================================
   STAYSEE PIZZA · Инициализация страницы
   ------------------------------------------------------------
   Порядок загрузки скриптов в index.html (должен сохраняться!):
     1. config.js
     2. pizzas.js
     3. reviews.js (REVIEWS_2GIS, YANDEX_REVIEWS)
     4. pizza-visual.js
     5. cart.js
     6. components.js
     7. checkout.js
     8. app.js (этот файл)
   ============================================================ */

"use strict";

document.addEventListener("DOMContentLoaded", () => {

  /* 1. Подстановка контактов / ссылок из CONFIG */
  applyConfig();
  applyConfigLinks(document);

  /* 2. Рендеринг контента из данных */
  renderTabs("all");
  renderMenu("all");
  Picker.renderOptions();
  renderReviews();

  /* 3. Hero: ротация пицц и фактов про них */
  initHeroRotator();

  /* 4. Делегирование кликов на кнопки корзины (один слушатель) */
  bindCartControls();

  /* 5. Хедер: тень при скролле + мобильная CTA-панель */
  const header = document.getElementById("header");
  window.addEventListener("scroll", () => {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    toggleMobileCta();
  }, { passive: true });
  toggleMobileCta();

  /* 6. Бургер-меню */
  const burger = document.getElementById("burgerBtn");
  if (burger) {
    burger.addEventListener("click", () => {
      const open = document.body.classList.toggle("is-menu-open");
      burger.setAttribute("aria-expanded", String(open));
      const mm = document.getElementById("mobileMenu");
      if (mm) mm.setAttribute("aria-hidden", String(!open));
    });

    // Закрытие мобильного меню по клику на ссылку
    $$("[data-mobile-close]").forEach(el =>
      el.addEventListener("click", () => {
        document.body.classList.remove("is-menu-open");
        burger.setAttribute("aria-expanded", "false");
      })
    );
  }

  /* 7. Мобильная нижняя панель (показываем, когда герой ушёл из вида) */
  function toggleMobileCta() {
    const cta = document.getElementById("mobileCtaBar");
    if (!cta) return;
    const heroBottom = window.innerHeight * 0.6;
    cta.classList.toggle("is-shown", window.scrollY > heroBottom);
  }

  // Мобильная кнопка корзины
  const mobileCartBtn = document.getElementById("mobileCartBtn");
  if (mobileCartBtn) mobileCartBtn.addEventListener("click", () => CartDrawer.open());

  /* 8. Табы категорий */
  const tabs = document.getElementById("categoryTabs");
  if (tabs) {
    tabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab");
      if (!btn) return;
      tabs.querySelectorAll(".tab").forEach(t => {
        const on = t === btn;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", String(on));
      });
      renderMenu(btn.dataset.cat);
    });
  }

  /* 9. Статус «Открыто / Закрыто» */
  renderOpenStatus();

  /* 10. Анимации появления */
  observeReveals(document);

  /* 11. Модалка карточки */
  Modal.bindDelegation();

  /* 12. Инициализация корзины.
         Перерисовка позиций внутри формы оформления подписана
         на Cart.onChange() внутри Checkout.init(). */
  CartDrawer.init();
  Cart.onChange(updateCartBadge);
  updateCartBadge();

  /* 13. Инициализация оформления заказа */
  Checkout.init();

  /* 14. Кнопка «Заказать» в header → открывает checkout или cart */
  const headerCheckoutBtn = document.getElementById("headerCheckoutBtn");
  if (headerCheckoutBtn) {
    headerCheckoutBtn.addEventListener("click", () => {
      CartDrawer.close();
      Checkout.open();
    });
  }

  /* 15. Карта не подключается: зоны доставки показываются списком
         в секции «Доставка» (js/data/config.js → DELIVERY_ZONES). */

  /* 16. Кнопки «Заказать» в hero / cta-final → scroll к меню или checkout */
  $$("[data-scroll-to-menu]").forEach(btn =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const menu = document.getElementById("menu");
      if (menu) menu.scrollIntoView({ behavior: "smooth" });
    })
  );

  $$("[data-scroll-to-pizza]").forEach(btn =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const pizza = findPizza(btn.dataset.pizza);
      if (pizza) Modal.open(pizza);
    })
  );
});

/* ---------- Делегирование кликов на кнопки корзины ---------- */

function bindCartControls() {
  document.addEventListener("click", (e) => {
    const inc = e.target.closest("[data-inc]");
    const dec = e.target.closest("[data-dec]");
    const add = e.target.closest("[data-add]");
    const remove = e.target.closest("[data-remove]");
    const checkout = e.target.closest("[data-checkout]");

    if (inc) {
      e.preventDefault();
      e.stopPropagation();
      Cart.inc(inc.dataset.inc);
      updateCartBadge();
      return;
    }
    if (dec) {
      e.preventDefault();
      e.stopPropagation();
      Cart.dec(dec.dataset.dec);
      updateCartBadge();
      return;
    }
    if (add) {
      e.preventDefault();
      e.stopPropagation();
      Cart.add(findPizza(add.dataset.add));
      updateCartBadge();
      return;
    }
    if (remove) {
      e.preventDefault();
      e.stopPropagation();
      Cart.remove(remove.dataset.remove);
      updateCartBadge();
      return;
    }
    if (checkout) {
      e.preventDefault();
      e.stopPropagation();
      CartDrawer.close();
      Checkout.open();
      return;
    }
  });
}

/* ---------- Статус работы ---------- */

function renderOpenStatus() {
  const chip = document.getElementById("openStatus");
  const text = document.getElementById("openStatusText");
  if (!chip || !text) return;

  const [oh, om] = CONFIG.WORKING_HOURS.open.split(":").map(Number);
  const [ch, cm] = CONFIG.WORKING_HOURS.close.split(":").map(Number);
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const open = mins >= oh * 60 + om && mins <= ch * 60 + cm;

  chip.hidden = false;
  chip.classList.toggle("is-closed", !open);
  text.textContent = open
    ? `Открыто до ${CONFIG.WORKING_HOURS.close}`
    : `Закрыто · откроемся в ${CONFIG.WORKING_HOURS.open}`;
}

/* ---------- Hero: ротация пицц и фактов ----------
   Ключевой момент: следующее фото загружается ЗАРАНЕЕ в кэш
   (через невидимый Image), и подмена src происходит только когда
   картинка уже готова. Поэтому тарелка никогда не остаётся пустой. */

function initHeroRotator() {
  const visual   = document.getElementById("heroVisual");
  const host     = document.getElementById("heroPizzaVisual");
  const photo    = document.getElementById("heroPhoto");
  const chipName = document.getElementById("heroChipName");
  const chipFact = document.getElementById("heroChipFact");
  const chipNew  = document.getElementById("heroChipNew");
  if (!visual || !host || !chipName) return;

  const names = (typeof HERO_ROTATION !== "undefined" && HERO_ROTATION.length)
    ? HERO_ROTATION
    : PIZZAS.map(p => p.name);
  const newItems = (typeof HERO_NEW !== "undefined" && HERO_NEW.length)
    ? HERO_NEW
    : [];

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let index = 0;
  let newIndex = 0;

  function byName(name) {
    return PIZZAS.find(p => p.name === name) || null;
  }

  function factFor(pizza) {
    const known = (typeof HERO_FACTS !== "undefined" && HERO_FACTS[pizza.name]) || "";
    return known || pizza.description || "";
  }

  /* Векторная заглушка — только если фото не загрузилось */
  function showFallback(pizza) {
    host.innerHTML = PIZZA_VISUAL.render(pizza, "hero");
  }

  /* Загрузка в кэш: готовность приходит в done(isOk) */
  function preload(pizza, done) {
    if (!photo) { done(false); return; }
    const img = new Image();
    img.onload  = () => done(true);
    img.onerror = () => done(false);
    img.src = CONFIG.photosDir + pizza.image;
  }

  /* Показ кадра: фото уже лежит в кэше, поэтому подмена мгновенная */
  function paint(pizza, hasPhoto) {
    if (photo) {
      host.innerHTML = "";
      if (hasPhoto) {
        photo.style.display = "";
        photo.onerror = () => { photo.style.display = "none"; showFallback(pizza); };
        photo.src = CONFIG.photosDir + pizza.image;
        photo.alt = `${pizza.name} — ${CONFIG.BRAND_NAME}`;
      } else {
        photo.style.display = "none";
        showFallback(pizza);
      }
    } else {
      showFallback(pizza);
    }

    chipName.textContent = pizza.name;
    if (chipFact) chipFact.textContent = factFor(pizza);
  }

  function paintNew() {
    if (!chipNew || !newItems.length) return;
    chipNew.textContent = "NEW: " + newItems[newIndex % newItems.length].label;
    newIndex++;
  }

  function step() {
    index = (index + 1) % names.length;
    const pizza = byName(names[index]);
    if (!pizza) return;

    // Гасим плашки сразу, фото оставляем на месте,
    // пока новое не будет готово в кэше
    if (!reduceMotion) visual.classList.add("is-switching");

    preload(pizza, (ok) => {
      paint(pizza, ok);
      paintNew();
      visual.classList.remove("is-switching");
    });
  }

  // Первый кадр: сразу показываем, фото догружается в фоне
  const first = byName(names[0]) || PIZZAS[0];
  paint(first, true);
  if (chipNew) {
    chipNew.textContent = newItems.length ? "NEW: " + newItems[0].label : "NEW";
    newIndex = 1;
  }

  if (names.length > 1) window.setInterval(step, 6000);
}
