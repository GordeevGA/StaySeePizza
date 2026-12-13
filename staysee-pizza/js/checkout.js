/* ============================================================
   STAYSEE PIZZA · Оформление заказа (js/checkout.js) — DEMO-FLOW
   ------------------------------------------------------------
   ⚠️  ДЕМОНСТРАЦИОННЫЙ ПОТОК. Бэкенда нет: заказ НЕ уходит на
   сервер. После отправки показывается экран подтверждения с
   номером заказа и предложением позвонить для подтверждения.
   Заказ сохраняется в localStorage (ключ staysee_orders_v1),
   чтобы сценарий можно было проверить.

   Чтобы подключить реальный приём — замените тело submit():
     await fetch(CONFIG.ORDERS_ENDPOINT, {method:"POST", body: JSON.stringify(order)})

   Зависимости: CONFIG (config.js), Cart (cart.js),
   fmtPrice / $ / $$ (components.js). Скрипт подключается ПОСЛЕ них.
   ============================================================ */

"use strict";

const Checkout = (() => {

  const ORDERS_KEY = "staysee_orders_v1";

  let mode = "delivery";   // "delivery" | "pickup"
  let zoneId = "";

  /* ---------- Вспомогательное ---------- */

  const val = (sel) => {
    const el = $(sel);
    return el ? el.value.trim() : "";
  };

  function showError(fieldId, msg) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.classList.add("field--error");
    const err = field.parentElement.querySelector(".field__error");
    if (err) err.textContent = msg;
  }

  function clearErrors() {
    $$(".field--error").forEach(el => {
      el.classList.remove("field--error");
      const err = el.parentElement.querySelector(".field__error");
      if (err) err.textContent = "";
    });
    const ze = $("#coZoneError");
    if (ze) ze.textContent = "";
  }

  function normalizePhone(v) {
    return String(v).replace(/\D/g, "");
  }

  function selectedZone() {
    return CONFIG.DELIVERY_ZONES.find(z => z.id === zoneId) || null;
  }

  function deliveryCost() {
    if (mode === "pickup") return CONFIG.DELIVERY_PRICES.pickup;
    const z = selectedZone();
    if (z) return z.price;
    return CONFIG.DELIVERY_PRICES.defaultPrice;
  }

  /* ---------- Переключение «Доставка / Самовывоз» ---------- */

  function setMode(m) {
    mode = m;
    const delivery = m === "delivery";

    $$("[data-checkout-mode]").forEach(btn => {
      const on = btn.dataset.checkoutMode === m;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });

    const dBox = $("#coDeliveryFields");
    const pBox = $("#coPickupFields");
    if (dBox) dBox.hidden = !delivery;
    if (pBox) pBox.hidden = delivery;

    renderTotals();
  }

  function setZone(id) {
    zoneId = id;
    renderTotals();
    renderDeliveryHint();
  }

  /* ---------- Итоги ---------- */

  function renderTotals() {
    const items = Cart.getItems();
    const sum = Cart.getTotal();
    const dCost = deliveryCost();
    const total = sum + dCost;

    const setText = (sel, text) => {
      const el = $(sel);
      if (el) el.textContent = text;
    };

    setText("#coItemsCount", String(Cart.getCount()));
    setText("#coSum", fmtPrice(sum));
    setText("#coDelivery", mode === "pickup"
      ? "бесплатно"
      : (dCost === 0 ? "бесплатно" : fmtPrice(dCost)));
    setText("#coTotal", fmtPrice(total));

    const btn = $("#coSubmitBtn");
    if (btn) btn.disabled = items.length === 0;

    const warn = $("#coEmptyWarn");
    if (warn) warn.hidden = items.length > 0;
  }

  /* ---------- Список позиций внутри формы ---------- */

  function renderItems() {
    const box = $("#coItems");
    if (!box) return;
    const items = Cart.getItems();

    if (!items.length) {
      box.innerHTML = `<p class="co-empty">Корзина пуста. Добавьте пиццу из <a href="#menu">меню</a>.</p>`;
      renderTotals();
      return;
    }

    box.innerHTML = items.map(it => {
      const src = CONFIG.photosDir + (it.image || "");
      return `
      <div class="co-item">
        <div class="co-item__thumb">
          <img src="${src}" alt="${escapeAttr(it.name)}" loading="lazy" onerror="this.remove()">
        </div>
        <div class="co-item__body">
          <p class="co-item__name">${it.name}</p>
          <p class="co-item__meta">${fmtPrice(it.price)} × <span data-co-qty="${escapeAttr(it.name)}">${it.qty}</span></p>
        </div>
        <span class="co-item__sum">${fmtPrice(it.price * it.qty)}</span>
        <button class="co-item__del" type="button" data-remove="${escapeAttr(it.name)}" aria-label="Удалить ${escapeAttr(it.name)}">✕</button>
      </div>`;
    }).join("");

    renderTotals();
  }

  /* ---------- Подсказка под списком зон (для drawer-контекста) ---------- */

  function renderDeliveryHint() {
    const el = $("#coZoneHint");
    if (!el) return;
    if (mode === "pickup") {
      el.textContent = `Самовывоз: ${CONFIG.ADDRESS}, ${CONFIG.WORKING_HOURS.open}–${CONFIG.WORKING_HOURS.close}. Бесплатно.`;
      return;
    }
    const z = selectedZone();
    el.textContent = z
      ? `Зона «${z.name}» · доставка ${z.price === 0 ? "бесплатно" : fmtPrice(z.price)}${z.minOrder ? ` · от ${fmtPrice(z.minOrder)}` : ""}${z.placeholder ? " · уточните у оператора" : ""}`
      : "Выберите зону доставки — стоимость рассчитается ниже.";
  }

  /* ---------- Список зон в форме ---------- */

  function renderZones() {
    const box = $("#coZones");
    if (!box) return;

    const draft = CONFIG.DELIVERY_ZONES.some(z => z.placeholder);

    box.innerHTML = CONFIG.DELIVERY_ZONES.map(z => `
      <label class="zone ${z.placeholder ? "zone--draft" : ""}">
        <input type="radio" name="coZone" value="${z.id}" ${z.id === zoneId ? "checked" : ""}>
        <span class="zone__body">
          <span class="zone__head">
            <span class="zone__name">${z.name}</span>
            ${z.placeholder ? `<span class="zone__tag">черново</span>` : ""}
          </span>
          <span class="zone__meta">
            ${z.price === 0 ? "доставка бесплатна" : `доставка ${fmtPrice(z.price)}`}
            ${z.minOrder ? ` · заказ от ${fmtPrice(z.minOrder)}` : ""}
          </span>
          ${z.note ? `<span class="zone__note">${z.note}</span>` : ""}
        </span>
      </label>`).join("") +
      (draft
        ? `<p class="zones__note">⚠️ Границы зон и цены — черновые (нет подтверждённых данных).
           Их задаёт владелец в <code>js/data/config.js</code> → <code>DELIVERY_ZONES</code>.</p>`
        : "");

    const err = $("#coZoneError");
    if (err) err.textContent = "";
    renderDeliveryHint();
  }

  /* ---------- Валидация ---------- */

  function validate() {
    clearErrors();
    let ok = true;

    if (val("#coName").length < 2) {
      showError("coName", "Как к вам обращаться?");
      ok = false;
    }

    if (normalizePhone(val("#coPhone")).length < 10) {
      showError("coPhone", "Нужен номер из 10–11 цифр");
      ok = false;
    }

    if (!Cart.getItems().length) {
      const warn = $("#coEmptyWarn");
      if (warn) warn.hidden = false;
      ok = false;
    }

    if (mode === "delivery") {
      if (val("#coAddress").length < 5) {
        showError("coAddress", "Улицу и дом — пожалуйста полностью");
        ok = false;
      }
      if (!zoneId) {
        const ze = $("#coZoneError");
        if (ze) ze.textContent = "Выберите зону доставки";
        ok = false;
      }
    }

    return ok;
  }

  /* ---------- Отправка (DEMO) ---------- */

  function submit(e) {
    e.preventDefault();
    if (!validate()) return;

    const order = {
      id: "SP-" + Date.now().toString().slice(-6),
      createdAt: new Date().toISOString(),
      name: val("#coName"),
      phone: val("#coPhone"),
      mode,
      address: mode === "delivery" ? {
        street:   val("#coAddress"),
        flat:     val("#coFlat"),
        entrance: val("#coEntrance"),
        floor:    val("#coFloor"),
        intercom: val("#coIntercom"),
      } : null,
      zone: mode === "delivery" ? selectedZone() : null,
      comment: val("#coComment"),
      items: Cart.getItems(),
      dishesTotal: Cart.getTotal(),
      delivery: deliveryCost(),
      total: Cart.getTotal() + deliveryCost(),
      demo: true,
    };

    try {
      const all = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
      all.push(order);
      localStorage.setItem(ORDERS_KEY, JSON.stringify(all.slice(-50)));
    } catch { /* ignore */ }

    Cart.clear();
    showSuccess(order);
  }

  /* ---------- Экран успеха ---------- */

  function showSuccess(order) {
    setText("#coDoneId", order.id);
    setText("#coDoneTotal", fmtPrice(order.total));
    setText("#coDoneMode", order.mode === "pickup"
      ? `Самовывоз · ${CONFIG.ADDRESS}`
      : `Доставка · ${order.address.street}${order.address.flat ? ", кв. " + order.address.flat : ""}`);

    const link = $("#coDonePhone");
    if (link) { link.href = CONFIG.PHONE_HREF; link.textContent = CONFIG.PHONE; }

    $("#checkoutFormView").hidden = true;
    $("#checkoutSuccessView").hidden = false;
  }

  const setText = (sel, text) => {
    const el = $(sel);
    if (el) el.textContent = text;
  };

  function resetForm() {
    const form = $("#coForm");
    if (form) form.reset();
    $("#checkoutFormView").hidden = false;
    $("#checkoutSuccessView").hidden = true;
    setMode("delivery");
  }

  /* ---------- Открыть / закрыть ---------- */

  function open() {
    const m = $("#checkoutModal");
    if (!m) return;

    if (!Cart.getItems().length) {
      CartDrawer.open();
      return;
    }

    resetForm();
    renderItems();
    renderZones();

    m.hidden = false;
    requestAnimationFrame(() => m.classList.add("is-open"));
    document.body.classList.add("is-locked");

    const first = $("#coName");
    if (first) setTimeout(() => first.focus(), 260);
  }

  function close() {
    const m = $("#checkoutModal");
    if (!m) return;
    m.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      if (!m.classList.contains("is-open")) m.hidden = true;
    }, 320);
  }

  function isOpen() {
    const m = $("#checkoutModal");
    return !!m && !m.hidden;
  }

  /* ---------- Init ---------- */

  function init() {
    $$("[data-checkout-mode]").forEach(btn =>
      btn.addEventListener("click", () => setMode(btn.dataset.checkoutMode))
    );

    $$("[data-close-checkout]").forEach(btn =>
      btn.addEventListener("click", close)
    );

    const form = $("#coForm");
    if (form) form.addEventListener("submit", submit);

    const zones = $("#coZones");
    if (zones) zones.addEventListener("change", (e) => {
      if (e.target.name === "coZone") setZone(e.target.value);
    });

    const backToMenu = $("#coEmptyLink");
    if (backToMenu) backToMenu.addEventListener("click", close);

    Cart.onChange(() => {
      const m = $("#checkoutModal");
      if (m && !m.hidden) renderItems();
      renderTotals();
    });

    setMode("delivery");
    renderTotals();
  }

  return { init, open, close, isOpen, renderDeliveryHint, renderTotals };
})();
