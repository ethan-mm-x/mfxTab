(function () {
  "use strict";

  const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  const ORDER_KEY = "mfxTab.linkOrder.v1";
  const DRAG_THRESHOLD = 6;

  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");
  const navEl = document.getElementById("category-nav");
  const gridEl = document.getElementById("links-grid");
  const titleEl = document.getElementById("links-heading");
  const hintEl = document.getElementById("category-hint");
  const formEl = document.getElementById("search-form");
  const inputEl = document.getElementById("search-input");

  const categories = window.MFXTAB_CATEGORIES || [];
  const links = window.MFXTAB_LINKS || [];

  let activeCategory = categories[0]?.id || "常用";
  let suppressClick = false;

  /** @type {null | {
   *   item: HTMLElement,
   *   ghost: HTMLElement,
   *   pointerId: number,
   *   offsetX: number,
   *   offsetY: number,
   *   startX: number,
   *   startY: number,
   *   active: boolean,
   *   moved: boolean
   * }} */
  let drag = null;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function tick() {
    const now = new Date();
    const hh = pad(now.getHours());
    const mm = pad(now.getMinutes());
    clockEl.textContent = `${hh}:${mm}`;
    clockEl.setAttribute("datetime", now.toISOString());

    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    dateEl.textContent = `${y}年${m}月${d}日 星期${WEEKDAYS[now.getDay()]}`;
  }

  function glyphFor(name) {
    const text = String(name || "").trim();
    if (!text) return "?";
    if (/^[A-Za-z]/.test(text)) return text.slice(0, 1).toUpperCase();
    return text.slice(0, 1);
  }

  function loadOrder() {
    try {
      const raw = localStorage.getItem(ORDER_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      return parsed;
    } catch {
      return {};
    }
  }

  function saveOrder(map) {
    localStorage.setItem(ORDER_KEY, JSON.stringify(map));
  }

  function sortByOrder(items, orderIds) {
    const index = new Map(
      (Array.isArray(orderIds) ? orderIds : []).map((id, i) => [id, i])
    );
    return items.slice().sort((a, b) => {
      const ai = index.has(a.id) ? index.get(a.id) : Number.MAX_SAFE_INTEGER;
      const bi = index.has(b.id) ? index.get(b.id) : Number.MAX_SAFE_INTEGER;
      if (ai !== bi) return ai - bi;
      return 0;
    });
  }

  function linksForCategory(categoryId) {
    const filtered = links.filter((item) => item.category === categoryId);
    const orderMap = loadOrder();
    return sortByOrder(filtered, orderMap[categoryId]);
  }

  function persistCurrentOrder() {
    const ids = Array.from(gridEl.children)
      .map((li) => li.dataset.id)
      .filter(Boolean);
    const orderMap = loadOrder();
    orderMap[activeCategory] = ids;
    saveOrder(orderMap);
  }

  function gridItems() {
    return Array.from(gridEl.children).filter((el) =>
      el.classList.contains("links__item")
    );
  }

  function captureRects(items) {
    return new Map(items.map((el) => [el, el.getBoundingClientRect()]));
  }

  function flipItems(beforeRects) {
    const items = gridItems();
    items.forEach((el) => {
      const prev = beforeRects.get(el);
      if (!prev) return;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (!dx && !dy) return;

      el.classList.add("is-flipping");
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.style.transition = "none";

      requestAnimationFrame(() => {
        el.style.transition = "";
        el.style.transform = "";
        const done = () => {
          el.classList.remove("is-flipping");
          el.removeEventListener("transitionend", done);
        };
        el.addEventListener("transitionend", done);
      });
    });
  }

  function moveGhost(clientX, clientY) {
    if (!drag) return;
    const x = clientX - drag.offsetX;
    const y = clientY - drag.offsetY;
    drag.ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function startDrag(item, event) {
    const rect = item.getBoundingClientRect();
    const ghost = item.cloneNode(true);
    ghost.removeAttribute("data-id");
    ghost.classList.add("link-drag-ghost");
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    document.body.appendChild(ghost);

    drag.active = true;
    drag.ghost = ghost;
    drag.offsetX = event.clientX - rect.left;
    drag.offsetY = event.clientY - rect.top;
    item.classList.add("is-placeholder");
    gridEl.classList.add("is-sorting");
    document.body.classList.add("is-link-dragging");
    moveGhost(event.clientX, event.clientY);

    try {
      item.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }

  function reorderToward(target) {
    if (!drag || !drag.active || !target || target === drag.item) return;
    if (!gridEl.contains(target)) return;

    const items = gridItems();
    const from = items.indexOf(drag.item);
    const to = items.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;

    const beforeRects = captureRects(items);
    const targetRect = target.getBoundingClientRect();
    const ghostRect = drag.ghost.getBoundingClientRect();
    const afterMid =
      ghostRect.left + ghostRect.width / 2 > targetRect.left + targetRect.width / 2;

    gridEl.insertBefore(drag.item, afterMid ? target.nextSibling : target);

    if (gridItems().indexOf(drag.item) === from) return;

    drag.moved = true;
    flipItems(beforeRects);
  }

  function hitItem(clientX, clientY) {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const el of stack) {
      if (!(el instanceof Element)) continue;
      const item = el.closest(".links__item");
      if (item && gridEl.contains(item) && !item.classList.contains("link-drag-ghost")) {
        return item;
      }
    }
    return null;
  }

  function endDrag() {
    if (!drag) return;
    const { item, ghost, active, moved, pointerId } = drag;

    if (active) {
      try {
        item.releasePointerCapture(pointerId);
      } catch {
        /* ignore */
      }
      item.classList.remove("is-placeholder");
      gridEl.classList.remove("is-sorting");
      document.body.classList.remove("is-link-dragging");
      ghost?.remove();
      if (moved) {
        persistCurrentOrder();
        suppressClick = true;
      }
    }

    drag = null;
  }

  function bindDrag(li) {
    li.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      // Only primary pointer; ignore multi-touch noise.
      if (drag) return;

      drag = {
        item: li,
        ghost: null,
        pointerId: event.pointerId,
        offsetX: 0,
        offsetY: 0,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        moved: false,
      };
    });
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.active) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      event.preventDefault();
      startDrag(drag.item, event);
      drag.moved = true;
    }

    event.preventDefault();
    moveGhost(event.clientX, event.clientY);

    const over = hitItem(event.clientX, event.clientY);
    if (over) reorderToward(over);
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    endDrag();
  }

  function renderNav() {
    navEl.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sidebar__item" + (cat.id === activeCategory ? " is-active" : "");
      btn.title = cat.name;
      btn.setAttribute("aria-label", cat.name);
      btn.setAttribute("aria-pressed", cat.id === activeCategory ? "true" : "false");
      btn.dataset.category = cat.id;

      const glyph = document.createElement("span");
      glyph.className = "sidebar__glyph";
      glyph.textContent = cat.glyph || glyphFor(cat.name);
      btn.appendChild(glyph);

      btn.addEventListener("click", () => {
        if (drag?.active) return;
        activeCategory = cat.id;
        renderNav();
        renderLinks();
      });

      navEl.appendChild(btn);
    });
  }

  function renderLinks() {
    endDrag();

    const filtered = linksForCategory(activeCategory);
    const cat = categories.find((c) => c.id === activeCategory);
    titleEl.textContent = cat?.name || activeCategory;
    hintEl.textContent = filtered.length ? `${filtered.length} 个快捷入口` : "暂无链接";

    gridEl.innerHTML = "";
    filtered.forEach((item) => {
      const li = document.createElement("li");
      li.dataset.id = item.id;
      li.className = "links__item";

      const a = document.createElement("a");
      a.className = "link-tile";
      a.href = item.url;
      a.rel = "noopener noreferrer";
      a.draggable = false;

      const icon = document.createElement("span");
      icon.className = "link-tile__icon";
      icon.textContent = glyphFor(item.name);
      if (item.color) {
        icon.style.setProperty("--tile-a", item.color[0]);
        icon.style.setProperty("--tile-b", item.color[1]);
      }

      const name = document.createElement("span");
      name.className = "link-tile__name";
      name.textContent = item.name;

      a.addEventListener("click", (event) => {
        if (suppressClick) {
          event.preventDefault();
          suppressClick = false;
        }
      });

      a.append(icon, name);
      li.appendChild(a);
      bindDrag(li);
      gridEl.appendChild(li);
    });
  }

  function looksLikeUrl(value) {
    const v = value.trim();
    if (!v) return false;
    if (/^https?:\/\//i.test(v)) return true;
    if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(v)) return true;
    return false;
  }

  formEl.addEventListener("submit", (event) => {
    const raw = inputEl.value.trim();
    if (!raw) {
      event.preventDefault();
      return;
    }

    if (looksLikeUrl(raw)) {
      event.preventDefault();
      const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      window.location.href = href;
    }
  });

  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  tick();
  renderNav();
  renderLinks();
  setInterval(tick, 1000);
})();
