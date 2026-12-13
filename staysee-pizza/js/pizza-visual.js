/* ============================================================
   STAYSEE PIZZA · Векторные заглушки
   ------------------------------------------------------------
   Если в assets/photos/ нет реального фото — карточка и модалка
   показывают векторную иллюстрацию, собранную из названия/категории.
   Когда фото появится, оно перекроет заглушку автоматически
   (в рендере карточки стоит <img onerror="this.remove()">).
   ============================================================ */

const PIZZA_VISUAL = (() => {
  "use strict";

  // Детерминированный «случай» по названию — у одной пиццы всегда одна картинка
  function seed(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function pick(arr, n) { return arr[n % arr.length]; }

  const PALETTES = [
    { dough: "#F2D6A0", crust: "#E0B56D", rim: "#C9934A" },
    { dough: "#EDD09A", crust: "#DBB06A", rim: "#C48E45" },
    { dough: "#F4DCA8", crust: "#E4BC74", rim: "#CC9950" },
  ];

  // Ингредиенты по тегам — рисуем узнаваемые кружки/фигуры
  const TOPPING_BY_TAG = {
    meat:    { color: "#C44835", kind: "round" },
    cheese:  { color: "#F5C84C", kind: "blob"  },
    seafood: { color: "#F08A6A", kind: "shrimp"},
    vegan:   { color: "#5A9A52", kind: "leaf"  },
    spicy:   { color: "#D42C1A", kind: "pepper"},
    classic: { color: "#5B944F", kind: "leaf"  },
    veggie:  { color: "#6AAA55", kind: "leaf"  },
    unusual: { color: "#E7A12F", kind: "star"  },
  };

  function toppingPositions(s) {
    // 8 позиций внутри круга пиццы, смещаем по seed
    const base = [
      [135, 98], [165, 92], [108, 125], [145, 130],
      [178, 128], [122, 158], [158, 160], [140, 188],
    ];
    return base.map(([x, y], i) => {
      const dx = ((s >> (i % 7)) % 11) - 5;
      const dy = ((s >> ((i + 2) % 7)) % 11) - 5;
      return [x + dx, y + dy];
    });
  }

  function drawTopping(kind, x, y, color, i) {
    const r = 7 + (i % 3);
    switch (kind) {
      case "round":
        return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity=".9"/>
                <circle cx="${x-1}" cy="${y-1}" r="${r-2.5}" fill="rgba(255,255,255,.12)"/>`;
      case "blob":
        return `<ellipse cx="${x}" cy="${y}" rx="${r+2}" ry="${r-1}" fill="${color}" opacity=".85" transform="rotate(${i*24} ${x} ${y})"/>`;
      case "leaf":
        return `<ellipse cx="${x}" cy="${y}" rx="${r-1}" ry="${r+1}" fill="${color}" opacity=".85" transform="rotate(${-30+i*20} ${x} ${y})"/>
                <line x1="${x}" y1="${y-r+1}" x2="${x}" y2="${y+r-1}" stroke="rgba(255,255,255,.35)" stroke-width="1" transform="rotate(${-30+i*20} ${x} ${y})"/>`;
      case "shrimp":
        return `<path d="M${x-r} ${y}c0-${r} ${r*2}-${r} ${r*2} 0s-${r*2} ${r} ${r*2} 0" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" opacity=".9"/>`;
      case "pepper":
        return `<path d="M${x} ${y-r}c${r} 0 ${r} ${r*1.4} 0 ${r*2}c-${r}-${r*.6}-${r}-${r*2} 0-${r*2}Z" fill="${color}" opacity=".9"/>`;
      case "star":
        return `<circle cx="${x}" cy="${y}" r="${r-1}" fill="${color}" opacity=".85"/>
                <circle cx="${x}" cy="${y}" r="${r-4}" fill="rgba(255,255,255,.3)"/>`;
      default:
        return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity=".85"/>`;
    }
  }

  /**
   * Возвращает HTML-строку с SVG-заглушкой пиццы.
   * @param {object} pizza — объект из PIZZAS
   * @param {"card"|"hero"|"modal"} variant
   */
  function render(pizza, variant = "card") {
    const s = seed(pizza.name || "pizza");
    const pal = pick(PALETTES, s);
    const isWhite = pizza.category === "white";
    const sauceColor = isWhite ? "#F3E6C6" : "#D44A32";
    const sauceOpacity = isWhite ? ".75" : ".7";

    // Выбираем 2-3 типа топпингов по тегам пиццы
    const tags = (pizza.tags || []).filter(t => TOPPING_BY_TAG[t]);
    const kinds = tags.length ? tags.slice(0, 3) : ["cheese", "classic"];
    const toppings = toppingPositions(s).map((pos, i) => {
      const tag = kinds[i % kinds.length];
      const def = TOPPING_BY_TAG[tag] || TOPPING_BY_TAG.cheese;
      return drawTopping(def.kind, pos[0], pos[1], def.color, i + s);
    }).join("");

    // Размер надписи для hero чуть меньше
    const labelSize = variant === "hero" ? 15 : 14;
    const safeName = escapeXml(pizza.name || "");

    return `<svg class="pizza-placeholder" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeName}">
  <defs>
    <radialGradient id="bg-${s}" cx="38%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#FFFDF5"/>
      <stop offset="100%" stop-color="#EADCC3"/>
    </radialGradient>
    <radialGradient id="dough-${s}" cx="40%" cy="35%" r="60%">
      <stop offset="0%" stop-color="${pal.dough}" stop-opacity=".98"/>
      <stop offset="100%" stop-color="${pal.crust}"/>
    </radialGradient>
    <filter id="shadow-${s}" x="-15%" y="-15%" width="140%" height="150%">
      <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#211E19" flood-opacity=".18"/>
    </filter>
  </defs>

  <!-- Фон карточки -->
  <rect width="280" height="280" fill="url(#bg-${s})"/>
  <circle cx="225" cy="48" r="70" fill="rgba(222,59,39,.04)"/>
  <circle cx="45"  cy="235" r="55" fill="rgba(222,59,39,.035)"/>

  <!-- Тарелка -->
  <ellipse cx="140" cy="210" rx="96" ry="18" fill="rgba(33,30,25,.07)"/>
  <circle cx="140" cy="140" r="104" fill="#FFFEF9" stroke="#E8DCC4" stroke-width="1.5"/>
  <circle cx="140" cy="140" r="100" fill="none" stroke="rgba(33,30,25,.04)" stroke-width="8"/>

  <!-- Пицца -->
  <g filter="url(#shadow-${s})">
    <circle cx="140" cy="138" r="82" fill="url(#dough-${s})"/>
    <!-- корочка -->
    <circle cx="140" cy="138" r="82" fill="none" stroke="${pal.rim}" stroke-width="11"/>
    <!-- "леопардовые" пятнышки корочки -->
    <circle cx="108" cy="68"  r="4" fill="${pal.rim}" opacity=".35"/>
    <circle cx="178" cy="72"  r="3.5" fill="${pal.rim}" opacity=".3"/>
    <circle cx="210" cy="115" r="3" fill="${pal.rim}" opacity=".35"/>
    <circle cx="202" cy="172" r="4" fill="${pal.rim}" opacity=".3"/>
    <circle cx="76"  cy="170" r="3.5" fill="${pal.rim}" opacity=".32"/>
    <circle cx="72"  cy="110" r="3" fill="${pal.rim}" opacity=".28"/>
    <!-- соус -->
    <circle cx="140" cy="138" r="70" fill="${sauceColor}" opacity="${sauceOpacity}"/>
    <!-- сыр / текстура -->
    <circle cx="140" cy="138" r="66" fill="rgba(255,252,240,.22)"/>
    ${toppings}
  </g>

  <!-- Подпись -->
  <text x="140" y="256" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${labelSize}" font-weight="700" fill="rgba(33,30,25,.35)" letter-spacing="1.5">${safeName.toUpperCase()}</text>
</svg>`;
  }

  function escapeXml(s) {
    return String(s).replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":"&apos;"})[c]);
  }

  // Запасная заглушка, если пицца не передана (hero без данных)
  function renderGeneric() {
    return render({ name: "Staysee Pizza", category: "red", tags: ["classic", "cheese"] }, "hero");
  }

  return { render, renderGeneric };
})();
