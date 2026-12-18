(function () {
  "use strict";

  const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  const ORDER_KEY = "mfxTab.linkOrder.v1";
  const LINK_MIGRATE_KEY = "mfxTab.linkMigrate.v2";
  const DRAG_THRESHOLD = 6;
  /** 从热搜榜并回常用时，清掉误删记录并补进顺序 */
  const RESTORED_LINK_IDS = ["zhihu", "juejin", "tieba"];

  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");
  const gridEl = document.getElementById("links-grid");
  const titleEl = document.getElementById("links-heading");
  const hintEl = document.getElementById("category-hint");
  const formEl = document.getElementById("search-form");
  const inputEl = document.getElementById("search-input");
  const shortcutsBtn = document.getElementById("shortcuts-btn");

  const links = window.MFXTAB_LINKS || [];
  const shortcuts = Array.isArray(window.MFXTAB_SHORTCUTS)
    ? window.MFXTAB_SHORTCUTS
    : [];
  let suppressClick = false;
  /** @type {HTMLElement | null} */
  let linkMenuEl = null;
  /** @type {HTMLElement | null} */
  let shortcutsOverlay = null;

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

  function readLinkStore() {
    try {
      const raw = localStorage.getItem(ORDER_KEY);
      if (!raw) return { order: [], removed: [] };
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.order)) {
        return {
          order: parsed.order.filter((id) => typeof id === "string"),
          removed: Array.isArray(parsed.removed)
            ? parsed.removed.filter((id) => typeof id === "string")
            : [],
        };
      }
      // 兼容旧版按分类存储的顺序
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const merged = [];
        const seen = new Set();
        Object.values(parsed).forEach((list) => {
          if (!Array.isArray(list)) return;
          list.forEach((id) => {
            if (typeof id === "string" && !seen.has(id)) {
              seen.add(id);
              merged.push(id);
            }
          });
        });
        return { order: merged, removed: [] };
      }
      return { order: [], removed: [] };
    } catch {
      return { order: [], removed: [] };
    }
  }

  function writeLinkStore(partial) {
    const current = readLinkStore();
    localStorage.setItem(
      ORDER_KEY,
      JSON.stringify({
        order: partial.order !== undefined ? partial.order : current.order,
        removed: partial.removed !== undefined ? partial.removed : current.removed,
      })
    );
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

  function migrateRestoredLinks() {
    if (localStorage.getItem(LINK_MIGRATE_KEY) === "1") return;
    const store = readLinkStore();
    const restore = new Set(RESTORED_LINK_IDS);
    const removed = store.removed.filter((id) => !restore.has(id));
    const order = store.order.slice();
    RESTORED_LINK_IDS.forEach((id) => {
      if (links.some((item) => item.id === id) && !order.includes(id)) {
        order.push(id);
      }
    });
    writeLinkStore({ order, removed });
    localStorage.setItem(LINK_MIGRATE_KEY, "1");
  }

  function orderedLinks() {
    migrateRestoredLinks();
    const { order, removed } = readLinkStore();
    const removedSet = new Set(removed);
    const visible = links.filter((item) => !removedSet.has(item.id));
    return sortByOrder(visible, order);
  }

  function persistCurrentOrder() {
    const ids = Array.from(gridEl.children)
      .map((li) => li.dataset.id)
      .filter(Boolean);
    writeLinkStore({ order: ids });
  }

  function removeLink(linkId) {
    const store = readLinkStore();
    const removed = store.removed.includes(linkId)
      ? store.removed
      : store.removed.concat(linkId);
    const order = store.order.filter((id) => id !== linkId);
    writeLinkStore({ order, removed });
    closeLinkMenu();
    renderLinks();
  }

  function closeLinkMenu() {
    if (linkMenuEl) {
      linkMenuEl.remove();
      linkMenuEl = null;
    }
  }

  function openLinkMenu(linkId, clientX, clientY) {
    closeLinkMenu();
    const link = links.find((item) => item.id === linkId);
    if (!link) return;

    linkMenuEl = document.createElement("div");
    linkMenuEl.className = "ctx-menu";
    linkMenuEl.setAttribute("role", "menu");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ctx-menu__item is-danger";
    btn.textContent = "删除";
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      removeLink(linkId);
    });
    linkMenuEl.appendChild(btn);

    linkMenuEl.style.left = "0px";
    linkMenuEl.style.top = "0px";
    document.body.appendChild(linkMenuEl);
    const rect = linkMenuEl.getBoundingClientRect();
    const left = Math.min(clientX, window.innerWidth - rect.width - 8);
    const top = Math.min(clientY, window.innerHeight - rect.height - 8);
    linkMenuEl.style.left = `${Math.max(8, left)}px`;
    linkMenuEl.style.top = `${Math.max(8, top)}px`;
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

  function closeShortcutsDialog() {
    if (!shortcutsOverlay) return;
    shortcutsOverlay.remove();
    shortcutsOverlay = null;
    if (shortcutsBtn) {
      shortcutsBtn.setAttribute("aria-expanded", "false");
    }
  }

  function openShortcutsDialog() {
    closeShortcutsDialog();
    closeLinkMenu();
    if (shortcutsBtn) shortcutsBtn.setAttribute("aria-expanded", "true");

    const overlay = document.createElement("div");
    overlay.className = "shortcuts-overlay";
    overlay.id = "shortcuts-dialog";

    const dialog = document.createElement("div");
    dialog.className = "shortcuts-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "shortcuts-dialog-title");

    const head = document.createElement("div");
    head.className = "shortcuts-dialog__head";

    const title = document.createElement("h3");
    title.id = "shortcuts-dialog-title";
    title.className = "shortcuts-dialog__title";
    title.textContent = "常用快捷键";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "shortcuts-dialog__close";
    closeBtn.setAttribute("aria-label", "关闭");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => closeShortcutsDialog());

    head.append(title, closeBtn);

    const list = document.createElement("ul");
    list.className = "shortcuts-list";

    shortcuts.forEach((item) => {
      const row = document.createElement("li");
      row.className = "shortcuts-row";

      const meta = document.createElement("div");
      meta.className = "shortcuts-row__meta";

      const name = document.createElement("span");
      name.className = "shortcuts-row__name";
      name.textContent = item.name;

      const desc = document.createElement("span");
      desc.className = "shortcuts-row__desc";
      desc.textContent = item.desc;

      meta.append(name, desc);

      const keys = document.createElement("div");
      keys.className = "shortcuts-row__keys";
      (item.keys || []).forEach((key, index) => {
        if (index > 0) {
          const plus = document.createElement("span");
          plus.className = "shortcuts-row__plus";
          plus.textContent = "+";
          keys.appendChild(plus);
        }
        const kbd = document.createElement("kbd");
        kbd.className = "shortcuts-key";
        kbd.textContent = key;
        keys.appendChild(kbd);
      });

      row.append(meta, keys);
      list.appendChild(row);
    });

    if (!shortcuts.length) {
      const empty = document.createElement("p");
      empty.className = "shortcuts-dialog__empty";
      empty.textContent = "暂无快捷键";
      dialog.append(head, empty);
    } else {
      dialog.append(head, list);
    }

    overlay.appendChild(dialog);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeShortcutsDialog();
    });

    document.body.appendChild(overlay);
    shortcutsOverlay = overlay;
    closeBtn.focus();
  }

  function createLinkTile(item) {
    const li = document.createElement("li");
    li.dataset.id = item.id;
    li.className = "links__item";

    const a = document.createElement("a");
    a.className = "link-tile";
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.draggable = false;

    const icon = document.createElement("span");
    icon.className = "link-tile__icon";
    if (item.icon) {
      icon.classList.add("has-image");
      const img = document.createElement("img");
      img.src = item.icon;
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      icon.appendChild(img);
    } else {
      icon.textContent = glyphFor(item.name);
      if (item.color) {
        icon.style.setProperty("--tile-a", item.color[0]);
        icon.style.setProperty("--tile-b", item.color[1]);
      }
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
    return li;
  }

  function renderLinks() {
    endDrag();
    closeLinkMenu();

    const items = orderedLinks();
    titleEl.textContent = "常用";
    hintEl.textContent = items.length ? `${items.length} 个快捷入口` : "暂无链接";

    gridEl.innerHTML = "";
    items.forEach((item) => {
      gridEl.appendChild(createLinkTile(item));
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

  gridEl.addEventListener("contextmenu", (event) => {
    const item =
      event.target instanceof Element ? event.target.closest(".links__item") : null;
    if (!item || !gridEl.contains(item)) return;
    event.preventDefault();
    event.stopPropagation();
    openLinkMenu(item.dataset.id, event.clientX, event.clientY);
  });

  document.addEventListener("pointerdown", (event) => {
    if (!linkMenuEl) return;
    if (event.target instanceof Node && linkMenuEl.contains(event.target)) return;
    closeLinkMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLinkMenu();
      closeShortcutsDialog();
    }
  });

  if (shortcutsBtn) {
    shortcutsBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (shortcutsOverlay) closeShortcutsDialog();
      else openShortcutsDialog();
    });
  }

  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  tick();
  renderLinks();
  setInterval(tick, 1000);
})();
