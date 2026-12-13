/* ============================================================
   STAYSEE PIZZA · Корзина (Cart)
   ------------------------------------------------------------
   Хранение: localStorage (ключ CONFIG.CART_KEY).
   Структура элемента: { id, name, price, weight, image, qty }
   id = pizza.name (уникально в меню).
   ============================================================ */

"use strict";

const Cart = (() => {

  let items = []; // [{id,name,price,weight,image,qty}]
  const listeners = new Set();

  /* ---------- Persistence ---------- */

  function load() {
    try {
      const raw = localStorage.getItem(CONFIG.CART_KEY);
      if (!raw) { items = []; return; }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) { items = []; return; }
      // Валидация: оставляем только объекты с нужными полями
      items = parsed.filter(it =>
        it && typeof it.id === "string" &&
        typeof it.price === "number" &&
        typeof it.qty === "number" && it.qty > 0
      ).map(it => ({
        id:     String(it.id),
        name:   String(it.name || it.id),
        price:  Number(it.price) || 0,
        weight: it.weight ?? null,
        image:  String(it.image || ""),
        qty:    Math.min(Math.max(1, Math.floor(it.qty)), CONFIG.MAX_QTY),
      }));
    } catch {
      items = [];
    }
  }

  function save() {
    try {
      localStorage.setItem(CONFIG.CART_KEY, JSON.stringify(items));
    } catch { /* quota / private mode — молча */ }
  }

  function notify() {
    save();
    const snapshot = getItems();
    listeners.forEach(fn => { try { fn(snapshot); } catch {} });
  }

  /* ---------- Public API ---------- */

  function getItems() {
    return items.map(it => ({ ...it }));
  }

  function getCount() {
    return items.reduce((s, it) => s + it.qty, 0);
  }

  function getTotal() {
    return items.reduce((s, it) => s + it.price * it.qty, 0);
  }

  function getQty(id) {
    const it = items.find(x => x.id === id);
    return it ? it.qty : 0;
  }

  function add(pizza, qty = 1) {
    if (!pizza || !pizza.name) return;
    const id = pizza.name;
    const existing = items.find(x => x.id === id);
    if (existing) {
      existing.qty = Math.min(existing.qty + qty, CONFIG.MAX_QTY);
    } else {
      items.push({
        id,
        name:   pizza.name,
        price:  Number(pizza.price) || 0,
        weight: pizza.weight ?? null,
        image:  pizza.image || "",
        qty:    Math.min(Math.max(1, qty), CONFIG.MAX_QTY),
      });
    }
    notify();
  }

  function remove(id) {
    items = items.filter(x => x.id !== id);
    notify();
  }

  function setQty(id, qty) {
    const it = items.find(x => x.id === id);
    if (!it) return;
    const q = Math.floor(Number(qty));
    if (!Number.isFinite(q) || q <= 0) {
      remove(id);
      return;
    }
    it.qty = Math.min(q, CONFIG.MAX_QTY);
    notify();
  }

  function inc(id) {
    const it = items.find(x => x.id === id);
    if (it) setQty(id, it.qty + 1);
  }

  function dec(id) {
    const it = items.find(x => x.id === id);
    if (it) setQty(id, it.qty - 1);
  }

  function clear() {
    items = [];
    notify();
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- Init ---------- */
  load();

  return { getItems, getCount, getTotal, getQty, add, remove, setQty, inc, dec, clear, onChange };
})();
