(function () {
  "use strict";

  const LEGACY_CARDS_KEY = "mfxTab.cards.v1";
  const WORKSPACES_KEY = "mfxTab.workspaces.v1";
  const WORKSPACE_META = [
    { id: "daily", name: "日常", key: "1" },
    { id: "news", name: "资讯", key: "2" },
    { id: "scripts", name: "脚本", key: "3" },
    { id: "skills", name: "skill", key: "4" },
  ];
  const DRAG_THRESHOLD = 6;
  const SIZES = ["1x1", "1x2", "2x1", "2x2", "2x3", "3x2", "4x2", "8x5"];
  /** 倒计时固定 2×2：与快捷链接同一套单元格，约等于四个链接位 */
  const COUNTDOWN_SIZES = ["2x2"];
  const DEFAULT_COUNTDOWN_SIZE = "2x2";
  /** 热搜固定 3×2：更宽的榜单阅读面 */
  const HOTSEARCH_SIZES = ["3x2"];
  const DEFAULT_HOTSEARCH_SIZE = "3x2";
  /** 下班倒计时固定 4×2：主计时 + 底栏两格 */
  const WORKDAY_SIZES = ["4x2"];
  const DEFAULT_WORKDAY_SIZE = "4x2";
  /** 待办固定 3×2：清单 + 底栏输入 */
  const TODO_SIZES = ["3x2"];
  const DEFAULT_TODO_SIZE = "3x2";
  /** Warp 脚本列表卡固定 3×2 */
  const WARP_SIZES = ["3x2"];
  const DEFAULT_WARP_SIZE = "3x2";
  /** skill 笔记卡固定铺满工作区，高度留给清单滚动 */
  const SKILL_SIZES = ["8x5"];
  const DEFAULT_SKILL_SIZE = "8x5";
  const FIXED_SIZE_TYPES = new Set([
    "countdown",
    "hotsearch",
    "workday",
    "todo",
    "warp",
    "skill",
  ]);
  /** 脚本工作区启动项：左名右按钮；tabConfig 对应 ~/.warp/tab_configs/<id>.toml */
  const WARP_SCRIPTS = [
    {
      id: "logs_be",
      name: "查看后端日志",
      tabConfig: "logs_be",
    },
  ];
  /** 新增卡片默认类型；后续可在菜单一级扩展类型选择 */
  const DEFAULT_NEW_TYPE = "blank";
  const TYPES = [
    { id: "blank", title: "卡片", body: "自定义卡片 · 后续扩展" },
    { id: "weather", title: "天气", body: "城市天气 · 即将接入" },
    { id: "countdown", title: "倒计时", body: "距离下一件事" },
    { id: "workday", title: "下班", body: "下班倒计时 · 发薪 · 周五" },
    { id: "todo", title: "待办", body: "清单 · 日期 · 优先级" },
    { id: "hotsearch", title: "热搜", body: "百度 · 微博 · 抖音 · GitHub" },
    { id: "memo", title: "备忘", body: "随手记一点想法" },
    {
      id: "warp",
      title: "脚本",
      body: "在 Warp 中运行本地脚本",
    },
    { id: "skill", title: "skill", body: "Matt skill 日常笔记" },
  ];
  let menuAnchor = { x: 0, y: 0 };
  /** 热搜当前平台（刷新默认百度，不落盘） */
  let hotsearchSource = "baidu";
  /** skill 笔记当前分组（刷新默认常用，不落盘） */
  let skillNoteTab = 0;
  /** @type {WeakMap<HTMLElement, number>} */
  const hotsearchTokens = new WeakMap();
  /** @type {number|null} */
  let workdayTimer = null;
  /** @type {number|null} */
  let workdayPetTimer = null;
  const WORKDAY_PET_FRAME_MS = 700;
  const WORKDAY_PET_FRAME_COUNT = 4;
  const WORKDAY_PET_BY_PHASE = {
    working: "stand",
    off: "happy",
    rest: "sleepy",
  };

  const boardEl = document.getElementById("card-board");
  const workspaceTabsEl = document.getElementById("workspace-tabs");
  if (!boardEl) return;

  /** @type {{ id: string; name: string; cards: { id: string; type: string; size: string }[] }[]} */
  let workspaces = [];
  let activeWorkspaceId = "daily";
  /** @type {{ id: string; type: string; size: string }[]} */
  let cards = [];
  let menuEl = null;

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

  function uid() {
    return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function defaultScriptsCards() {
    return [{ id: "c_warp", type: "warp", size: DEFAULT_WARP_SIZE }];
  }

  function defaultSkillCards() {
    return [{ id: "c_skill", type: "skill", size: DEFAULT_SKILL_SIZE }];
  }

  function defaultDailyCards() {
    return [
      { id: "c_weather", type: "weather", size: "1x1" },
      { id: "c_countdown", type: "countdown", size: DEFAULT_COUNTDOWN_SIZE },
      { id: "c_memo", type: "memo", size: "1x1" },
    ];
  }

  function defaultNewsCards() {
    return [
      { id: "c_hotsearch", type: "hotsearch", size: DEFAULT_HOTSEARCH_SIZE },
    ];
  }

  function defaultCardsFor(workspaceId) {
    if (workspaceId === "scripts") return defaultScriptsCards();
    if (workspaceId === "news") return defaultNewsCards();
    if (workspaceId === "skills") return defaultSkillCards();
    return defaultDailyCards();
  }

  function isValidSize(size) {
    return SIZES.includes(size);
  }

  function isValidType(type) {
    return TYPES.some((t) => t.id === type);
  }

  function normalizeCard(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (typeof raw.id !== "string" || !raw.id) return null;
    if (!isValidType(raw.type) || !isValidSize(raw.size)) return null;
    let size = raw.size;
    // 倒计时固定 2x2；热搜/待办固定 3x2；下班固定 4x2
    if (raw.type === "countdown" && size !== DEFAULT_COUNTDOWN_SIZE) {
      size = DEFAULT_COUNTDOWN_SIZE;
    }
    if (raw.type === "hotsearch" && size !== DEFAULT_HOTSEARCH_SIZE) {
      size = DEFAULT_HOTSEARCH_SIZE;
    }
    if (raw.type === "todo" && size !== DEFAULT_TODO_SIZE) {
      size = DEFAULT_TODO_SIZE;
    }
    if (raw.type === "workday" && size !== DEFAULT_WORKDAY_SIZE) {
      size = DEFAULT_WORKDAY_SIZE;
    }
    if (raw.type === "warp" && size !== DEFAULT_WARP_SIZE) {
      size = DEFAULT_WARP_SIZE;
    }
    if (raw.type === "skill" && size !== DEFAULT_SKILL_SIZE) {
      size = DEFAULT_SKILL_SIZE;
    }
    return { id: raw.id, type: raw.type, size };
  }

  function cleanCardList(list) {
    return (Array.isArray(list) ? list : []).map(normalizeCard).filter(Boolean);
  }

  function buildDefaultWorkspaces() {
    return WORKSPACE_META.map((meta) => ({
      id: meta.id,
      name: meta.name,
      cards: defaultCardsFor(meta.id),
    }));
  }

  function migrateLegacyCards(list) {
    const cleaned = cleanCardList(list);
    const daily = cleaned.filter(
      (c) => c.type !== "hotsearch" && c.type !== "warp" && c.type !== "skill"
    );
    const news = cleaned.filter((c) => c.type === "hotsearch");
    const scripts = cleaned.filter((c) => c.type === "warp");
    const skills = cleaned.filter((c) => c.type === "skill");
    return [
      {
        id: "daily",
        name: "日常",
        cards: daily.length ? daily : defaultDailyCards(),
      },
      {
        id: "news",
        name: "资讯",
        cards: news.length ? news : defaultNewsCards(),
      },
      {
        id: "scripts",
        name: "脚本",
        cards: scripts.length ? scripts : defaultScriptsCards(),
      },
      {
        id: "skills",
        name: "skill",
        cards: skills.length ? skills : defaultSkillCards(),
      },
    ];
  }

  function normalizeWorkspaces(rawList) {
    const byId = new Map();
    (Array.isArray(rawList) ? rawList : []).forEach((ws) => {
      if (!ws || typeof ws !== "object") return;
      if (typeof ws.id !== "string" || !ws.id) return;
      byId.set(ws.id, {
        id: ws.id,
        name:
          typeof ws.name === "string" && ws.name
            ? ws.name
            : WORKSPACE_META.find((m) => m.id === ws.id)?.name || ws.id,
        cards: cleanCardList(ws.cards),
      });
    });
    return WORKSPACE_META.map((meta) => {
      const existing = byId.get(meta.id);
      if (existing) {
        return {
          id: meta.id,
          name: meta.name,
          cards: existing.cards.length
            ? existing.cards
            : defaultCardsFor(meta.id),
        };
      }
      return {
        id: meta.id,
        name: meta.name,
        cards: defaultCardsFor(meta.id),
      };
    });
  }

  function getActiveWorkspace() {
    return (
      workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null
    );
  }

  function syncCardsFromActive() {
    const ws = getActiveWorkspace();
    cards = ws ? ws.cards : [];
  }

  function persistState() {
    const ws = getActiveWorkspace();
    if (ws) ws.cards = cards;
    localStorage.setItem(
      WORKSPACES_KEY,
      JSON.stringify({
        activeId: activeWorkspaceId,
        workspaces: workspaces.map((w) => ({
          id: w.id,
          name: w.name,
          cards: cleanCardList(w.cards),
        })),
      })
    );
  }

  function saveCards(list) {
    cards = Array.isArray(list) ? list : [];
    persistState();
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(WORKSPACES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        workspaces = normalizeWorkspaces(parsed?.workspaces);
        const wanted =
          typeof parsed?.activeId === "string" ? parsed.activeId : "daily";
        activeWorkspaceId = workspaces.some((w) => w.id === wanted)
          ? wanted
          : workspaces[0].id;
        syncCardsFromActive();
        persistState();
        return;
      }

      const legacyRaw = localStorage.getItem(LEGACY_CARDS_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        const list = Array.isArray(legacy?.cards) ? legacy.cards : null;
        workspaces = list
          ? migrateLegacyCards(list)
          : buildDefaultWorkspaces();
        activeWorkspaceId = "daily";
        syncCardsFromActive();
        persistState();
        return;
      }
    } catch {
      /* fall through */
    }

    workspaces = buildDefaultWorkspaces();
    activeWorkspaceId = "daily";
    syncCardsFromActive();
    persistState();
  }

  function setActiveWorkspace(id) {
    if (!workspaces.some((w) => w.id === id)) return;
    if (id === activeWorkspaceId) return;
    persistState();
    activeWorkspaceId = id;
    syncCardsFromActive();
    persistState();
    renderWorkspaceTabs();
    renderBoard();
  }

  function renderWorkspaceTabs() {
    if (!workspaceTabsEl) return;
    workspaceTabsEl.innerHTML = "";
    WORKSPACE_META.forEach((meta) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "workspace-tab" +
        (meta.id === activeWorkspaceId ? " is-active" : "");
      btn.dataset.workspaceId = meta.id;
      btn.setAttribute("role", "tab");
      btn.setAttribute(
        "aria-selected",
        meta.id === activeWorkspaceId ? "true" : "false"
      );
      btn.setAttribute("aria-label", `${meta.name}，快捷键 ⌥${meta.key}`);

      const name = document.createElement("span");
      name.className = "workspace-tab__name";
      name.textContent = meta.name;

      const hint = document.createElement("kbd");
      hint.className = "workspace-tab__key";
      hint.textContent = `⌥${meta.key}`;

      btn.append(name, hint);
      btn.addEventListener("click", () => setActiveWorkspace(meta.id));
      workspaceTabsEl.appendChild(btn);
    });
  }

  function typeMeta(typeId) {
    return TYPES.find((t) => t.id === typeId) || TYPES[0];
  }

  function persistOrderFromDom() {
    const ids = Array.from(boardEl.querySelectorAll(".card"))
      .map((el) => el.dataset.id)
      .filter(Boolean);
    const map = new Map(cards.map((c) => [c.id, c]));
    cards = ids.map((id) => map.get(id)).filter(Boolean);
    saveCards(cards);
  }

  function closeMenu() {
    if (menuEl) {
      menuEl.remove();
      menuEl = null;
    }
  }

  function placeMenu(x, y) {
    if (!menuEl) return;
    menuEl.style.left = "0px";
    menuEl.style.top = "0px";
    document.body.appendChild(menuEl);
    const rect = menuEl.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 8);
    const top = Math.min(y, window.innerHeight - rect.height - 8);
    menuEl.style.left = `${Math.max(8, left)}px`;
    menuEl.style.top = `${Math.max(8, top)}px`;
  }

  function makeMenuButton(label, onClick, opts = {}) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "ctx-menu__item" +
      (opts.danger ? " is-danger" : "") +
      (opts.submenu ? " has-submenu" : "");
    btn.textContent = label;
    if (opts.disabled) {
      btn.disabled = true;
      return btn;
    }
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      onClick();
    });
    return btn;
  }

  function makeMenuLabel(text) {
    const el = document.createElement("div");
    el.className = "ctx-menu__label";
    el.textContent = text;
    return el;
  }

  function ensureMenu() {
    if (menuEl) {
      menuEl.innerHTML = "";
      return menuEl;
    }
    menuEl = document.createElement("div");
    menuEl.className = "ctx-menu";
    menuEl.setAttribute("role", "menu");
    return menuEl;
  }

  function showBoardRootMenu() {
    const menu = ensureMenu();
    menu.appendChild(
      makeMenuButton("新增卡片", () => showBoardSizeMenu(DEFAULT_NEW_TYPE), {
        submenu: true,
      })
    );
    menu.appendChild(
      makeMenuButton("新增倒计时", () => {
        cards.push({
          id: uid(),
          type: "countdown",
          size: DEFAULT_COUNTDOWN_SIZE,
        });
        saveCards(cards);
        closeMenu();
        renderBoard();
      })
    );
    menu.appendChild(
      makeMenuButton("新增热搜", () => {
        cards.push({
          id: uid(),
          type: "hotsearch",
          size: DEFAULT_HOTSEARCH_SIZE,
        });
        saveCards(cards);
        closeMenu();
        renderBoard();
      })
    );
    menu.appendChild(
      makeMenuButton("新增下班", () => {
        cards.push({
          id: uid(),
          type: "workday",
          size: DEFAULT_WORKDAY_SIZE,
        });
        saveCards(cards);
        closeMenu();
        renderBoard();
      })
    );
    menu.appendChild(
      makeMenuButton("新增待办", () => {
        cards.push({
          id: uid(),
          type: "todo",
          size: DEFAULT_TODO_SIZE,
        });
        saveCards(cards);
        closeMenu();
        renderBoard();
      })
    );
    placeMenu(menuAnchor.x, menuAnchor.y);
  }

  function sizesForType(type) {
    if (type === "countdown") return COUNTDOWN_SIZES;
    if (type === "hotsearch") return HOTSEARCH_SIZES;
    if (type === "workday") return WORKDAY_SIZES;
    if (type === "todo") return TODO_SIZES;
    if (type === "warp") return WARP_SIZES;
    if (type === "skill") return SKILL_SIZES;
    return SIZES;
  }

  function showBoardSizeMenu(cardType) {
    const type = isValidType(cardType) ? cardType : DEFAULT_NEW_TYPE;
    const menu = ensureMenu();
    menu.appendChild(makeMenuButton("← 返回", () => showBoardRootMenu()));
    menu.appendChild(makeMenuLabel("选择尺寸"));
    const group = document.createElement("div");
    group.className = "ctx-menu__group";
    sizesForType(type).forEach((size) => {
      group.appendChild(
        makeMenuButton(size.replace("x", " × "), () => {
          cards.push({ id: uid(), type, size });
          saveCards(cards);
          closeMenu();
          renderBoard();
        })
      );
    });
    menu.appendChild(group);
    placeMenu(menuAnchor.x, menuAnchor.y);
  }

  function openBoardMenu(clientX, clientY) {
    closeMenu();
    menuAnchor = { x: clientX, y: clientY };
    showBoardRootMenu();
  }

  function openCardMenu(cardId, clientX, clientY) {
    closeMenu();
    const card = cards.find((c) => c.id === cardId);
    if (!card) return;

    menuEl = document.createElement("div");
    menuEl.className = "ctx-menu";
    menuEl.setAttribute("role", "menu");

    if (!FIXED_SIZE_TYPES.has(card.type)) {
      menuEl.appendChild(makeMenuLabel("调整尺寸"));
      sizesForType(card.type).forEach((size) => {
        const label = size === card.size ? `${size} · 当前` : size;
        menuEl.appendChild(
          makeMenuButton(label, () => {
            card.size = size;
            saveCards(cards);
            closeMenu();
            renderBoard();
          }, { disabled: size === card.size })
        );
      });

      const sep = document.createElement("hr");
      sep.className = "ctx-menu__sep";
      menuEl.appendChild(sep);
    }

    menuEl.appendChild(
      makeMenuButton("删除卡片", () => {
        cards = cards.filter((c) => c.id !== cardId);
        saveCards(cards);
        closeMenu();
        renderBoard();
      }, { danger: true })
    );

    placeMenu(clientX, clientY);
  }

  function boardCards() {
    return Array.from(boardEl.querySelectorAll(":scope > .card"));
  }

  function captureRects(items) {
    return new Map(items.map((el) => [el, el.getBoundingClientRect()]));
  }

  function flipItems(beforeRects) {
    boardCards().forEach((el) => {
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
    if (!drag?.ghost) return;
    const x = clientX - drag.offsetX;
    const y = clientY - drag.offsetY;
    drag.ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function startDrag(item, event) {
    const rect = item.getBoundingClientRect();
    const ghost = item.cloneNode(true);
    ghost.removeAttribute("data-id");
    ghost.classList.add("card-drag-ghost");
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    document.body.appendChild(ghost);

    drag.active = true;
    drag.ghost = ghost;
    drag.offsetX = event.clientX - rect.left;
    drag.offsetY = event.clientY - rect.top;
    item.classList.add("is-placeholder");
    boardEl.classList.add("is-sorting");
    document.body.classList.add("is-card-dragging");
    moveGhost(event.clientX, event.clientY);

    try {
      item.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }

  function reorderToward(target) {
    if (!drag?.active || !target || target === drag.item) return;
    if (!boardEl.contains(target)) return;

    const items = boardCards();
    const from = items.indexOf(drag.item);
    const to = items.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;

    const beforeRects = captureRects(items);
    const targetRect = target.getBoundingClientRect();
    const ghostRect = drag.ghost.getBoundingClientRect();
    const afterMid =
      ghostRect.left + ghostRect.width / 2 > targetRect.left + targetRect.width / 2;

    boardEl.insertBefore(drag.item, afterMid ? target.nextSibling : target);
    if (boardCards().indexOf(drag.item) === from) return;

    drag.moved = true;
    flipItems(beforeRects);
  }

  function hitCard(clientX, clientY) {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const el of stack) {
      if (!(el instanceof Element)) continue;
      const card = el.closest(".card");
      if (
        card &&
        boardEl.contains(card) &&
        !card.classList.contains("card-drag-ghost")
      ) {
        return card;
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
      boardEl.classList.remove("is-sorting");
      document.body.classList.remove("is-card-dragging");
      ghost?.remove();
      if (moved) persistOrderFromDom();
    }

    drag = null;
  }

  function bindCardDrag(cardEl) {
    cardEl.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (drag) return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          "a, button, input, label, textarea, select, .hotsearch-tabs, .todo-card, .skill-note"
        )
      ) {
        return;
      }
      closeMenu();

      drag = {
        item: cardEl,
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
    const over = hitCard(event.clientX, event.clientY);
    if (over) reorderToward(over);
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    endDrag();
  }

  function renderCountdownBody(article) {
    const upcoming =
      typeof window.MFXTAB_getUpcomingHolidays === "function"
        ? window.MFXTAB_getUpcomingHolidays(new Date(), 3)
        : [];

    if (!upcoming.length) {
      const empty = document.createElement("p");
      empty.className = "card__body";
      empty.textContent = "暂无即将到来的假期";
      article.appendChild(empty);
      return;
    }

    const list = document.createElement("ul");
    list.className = "holiday-list";

    upcoming.forEach((item) => {
      const row = document.createElement("li");
      row.className = "holiday-row";

      const left = document.createElement("div");
      left.className = "holiday-row__left";

      const name = document.createElement("span");
      name.className = "holiday-row__name";
      name.textContent = item.name;

      const range = document.createElement("span");
      range.className = "holiday-row__range";
      range.textContent = item.rangeLabel;

      left.append(name, range);

      const days = document.createElement("span");
      days.className = "holiday-row__days";
      const daysNum = document.createElement("span");
      daysNum.className = "holiday-row__days-num";
      daysNum.textContent = String(item.daysLeft);
      const daysUnit = document.createElement("span");
      daysUnit.className = "holiday-row__days-unit";
      daysUnit.textContent = "天";
      days.append(daysNum, daysUnit);

      row.append(left, days);
      list.appendChild(row);
    });

    article.appendChild(list);
  }

  function hotsearchApi() {
    return window.MFXTAB_hotsearch || null;
  }

  function setHotsearchStatus(statusEl, text) {
    statusEl.hidden = !text;
    statusEl.textContent = text || "";
  }

  /** 热搜链接强制开 Chrome 标签，避开本机 GitHub PWA / 应用劫持 */
  function openHotsearchUrl(url) {
    if (!url) return;
    if (
      typeof chrome !== "undefined" &&
      chrome.tabs &&
      typeof chrome.tabs.create === "function"
    ) {
      chrome.tabs.create({ url });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function renderHotsearchList(listEl, items, formatHot) {
    listEl.innerHTML = "";
    items.forEach((item) => {
      const row = document.createElement("li");
      row.className = "hotsearch-row";

      const rank = document.createElement("span");
      rank.className = "hotsearch-row__rank";
      if (item.rank <= 3) rank.classList.add("is-top");
      rank.textContent = String(item.rank);

      const title = document.createElement(item.url ? "a" : "span");
      title.className = "hotsearch-row__title";
      title.textContent = item.title;
      title.title =
        item.desc && typeof item.desc === "string" && item.desc
          ? item.desc
          : item.title;
      if (item.url) {
        title.href = item.url;
        title.target = "_blank";
        title.rel = "noopener noreferrer";
        title.addEventListener("click", (event) => {
          if (event.defaultPrevented) return;
          if (event.button !== 0) return;
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          event.preventDefault();
          openHotsearchUrl(item.url);
        });
      }

      const hot = document.createElement("span");
      hot.className = "hotsearch-row__hot";
      hot.textContent = formatHot(item.hot);

      row.append(rank, title, hot);
      listEl.appendChild(row);
    });
  }

  function loadHotsearchInto(article, sourceId) {
    const api = hotsearchApi();
    const statusEl = article.querySelector(".hotsearch-status");
    const listEl = article.querySelector(".hotsearch-list");
    if (!statusEl || !listEl) return;

    const token = (hotsearchTokens.get(article) || 0) + 1;
    hotsearchTokens.set(article, token);
    listEl.innerHTML = "";

    if (!api || typeof api.fetchSource !== "function") {
      setHotsearchStatus(statusEl, "热搜模块未加载");
      return;
    }

    setHotsearchStatus(statusEl, "加载中…");

    api
      .fetchSource(sourceId)
      .then((result) => {
        if (hotsearchTokens.get(article) !== token) return;
        if (!result.items.length) {
          setHotsearchStatus(statusEl, "暂无热搜数据");
          return;
        }
        setHotsearchStatus(statusEl, "");
        renderHotsearchList(listEl, result.items, api.formatHot);
      })
      .catch((err) => {
        if (hotsearchTokens.get(article) !== token) return;
        const msg =
          err && typeof err.message === "string" && err.message
            ? err.message
            : "热搜加载失败";
        setHotsearchStatus(statusEl, msg);
      });
  }

  function renderHotsearchBody(article) {
    const api = hotsearchApi();
    const sources =
      api && Array.isArray(api.SOURCES) && api.SOURCES.length
        ? api.SOURCES
        : [
            { id: "baidu", label: "百度" },
            { id: "weibo", label: "微博" },
            { id: "douyin", label: "抖音" },
            { id: "github", label: "GitHub" },
          ];

    if (!api || !api.isValidSource(hotsearchSource)) {
      hotsearchSource = sources[0].id;
    }

    const tabs = document.createElement("div");
    tabs.className = "hotsearch-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "热搜平台");

    sources.forEach((source) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hotsearch-tab";
      btn.setAttribute("role", "tab");
      btn.dataset.source = source.id;
      btn.textContent = source.label;
      const selected = source.id === hotsearchSource;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected) btn.classList.add("is-active");
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (hotsearchSource === source.id) return;
        hotsearchSource = source.id;
        tabs.querySelectorAll(".hotsearch-tab").forEach((el) => {
          const on = el.dataset.source === hotsearchSource;
          el.classList.toggle("is-active", on);
          el.setAttribute("aria-selected", on ? "true" : "false");
        });
        loadHotsearchInto(article, hotsearchSource);
      });
      tabs.appendChild(btn);
    });

    const status = document.createElement("p");
    status.className = "hotsearch-status";
    status.setAttribute("role", "status");

    const list = document.createElement("ul");
    list.className = "hotsearch-list";

    article.append(tabs, status, list);
    loadHotsearchInto(article, hotsearchSource);
  }

  function stopWorkdayTimer() {
    if (workdayTimer != null) {
      clearInterval(workdayTimer);
      workdayTimer = null;
    }
  }

  function stopWorkdayPetTimer() {
    if (workdayPetTimer != null) {
      clearInterval(workdayPetTimer);
      workdayPetTimer = null;
    }
  }

  function workdayPetState(phase) {
    return WORKDAY_PET_BY_PHASE[phase] || WORKDAY_PET_BY_PHASE.working;
  }

  function workdayPetSrc(state, frameIndex) {
    const frame = (frameIndex % WORKDAY_PET_FRAME_COUNT) + 1;
    return `assets/pets/leilei/${state}/${state}-${frame}.png`;
  }

  function syncWorkdayPet(article, phase, resetFrame) {
    const img = article.querySelector(".workday-pet__img");
    const pet = article.querySelector(".workday-pet");
    if (!(img instanceof HTMLImageElement)) return;
    const state = workdayPetState(phase);
    const prevState = article.dataset.petState || "";
    let frame = Number(article.dataset.petFrame || "0");
    if (resetFrame || prevState !== state || !Number.isFinite(frame)) {
      frame = 0;
    }
    article.dataset.petState = state;
    article.dataset.petFrame = String(frame);
    if (pet instanceof HTMLElement) pet.dataset.state = state;
    const nextSrc = workdayPetSrc(state, frame);
    if (img.getAttribute("src") !== nextSrc) {
      img.src = nextSrc;
    }
  }

  function applyWorkdaySnapshot(article, snap) {
    const clockEl = article.querySelector(".workday-clock");
    const paydayEl = article.querySelector('[data-metric="payday"] .workday-metric__value');
    const fridayEl = article.querySelector('[data-metric="friday"] .workday-metric__value');
    if (clockEl) clockEl.textContent = snap.clock;
    if (paydayEl) paydayEl.textContent = String(snap.paydayDays);
    if (fridayEl) fridayEl.textContent = String(snap.fridayDays);
    const phaseChanged = article.dataset.phase !== snap.phase;
    article.dataset.phase = snap.phase;
    syncWorkdayPet(article, snap.phase, phaseChanged);
  }

  function tickWorkdayCards() {
    const api = window.MFXTAB_workday;
    if (!api || typeof api.getSnapshot !== "function") return;
    const snap = api.getSnapshot(new Date());
    boardEl.querySelectorAll('.card[data-type="workday"]').forEach((article) => {
      applyWorkdaySnapshot(article, snap);
    });
  }

  function tickWorkdayPets() {
    boardEl.querySelectorAll('.card[data-type="workday"]').forEach((article) => {
      const img = article.querySelector(".workday-pet__img");
      if (!(img instanceof HTMLImageElement)) return;
      const state = article.dataset.petState || workdayPetState(article.dataset.phase);
      let frame = Number(article.dataset.petFrame || "0");
      if (!Number.isFinite(frame)) frame = 0;
      frame = (frame + 1) % WORKDAY_PET_FRAME_COUNT;
      article.dataset.petState = state;
      article.dataset.petFrame = String(frame);
      img.src = workdayPetSrc(state, frame);
    });
  }

  function startWorkdayTimerIfNeeded() {
    stopWorkdayTimer();
    stopWorkdayPetTimer();
    if (!cards.some((c) => c.type === "workday")) return;
    tickWorkdayCards();
    workdayTimer = window.setInterval(tickWorkdayCards, 1000);
    workdayPetTimer = window.setInterval(tickWorkdayPets, WORKDAY_PET_FRAME_MS);
  }

  function makeWorkdayMetric(key, name) {
    const cell = document.createElement("div");
    cell.className = "workday-metric";
    cell.dataset.metric = key;

    const nameEl = document.createElement("span");
    nameEl.className = "workday-metric__name";
    nameEl.textContent = name;

    const valueWrap = document.createElement("div");
    valueWrap.className = "workday-metric__value-wrap";

    const valueEl = document.createElement("span");
    valueEl.className = "workday-metric__value";
    valueEl.textContent = "—";

    const unitEl = document.createElement("span");
    unitEl.className = "workday-metric__unit";
    unitEl.textContent = "天";

    valueWrap.append(valueEl, unitEl);
    cell.append(nameEl, valueWrap);
    return cell;
  }

  function renderWorkdayBody(article) {
    const main = document.createElement("div");
    main.className = "workday-main";

    const clock = document.createElement("p");
    clock.className = "workday-clock";
    clock.setAttribute("aria-live", "polite");
    clock.textContent = "00:00:00";

    main.append(clock);

    const bottom = document.createElement("div");
    bottom.className = "workday-bottom";

    const metrics = document.createElement("div");
    metrics.className = "workday-metrics";
    metrics.append(
      makeWorkdayMetric("payday", "发薪"),
      makeWorkdayMetric("friday", "周五")
    );

    const pet = document.createElement("div");
    pet.className = "workday-pet";
    pet.dataset.state = "stand";
    pet.setAttribute("aria-hidden", "true");

    const bubble = document.createElement("span");
    bubble.className = "workday-bubble";
    bubble.textContent = "等你下班";

    const petImg = document.createElement("img");
    petImg.className = "workday-pet__img";
    petImg.alt = "";
    petImg.draggable = false;
    petImg.src = workdayPetSrc("stand", 0);
    pet.append(bubble, petImg);

    bottom.append(metrics, pet);
    article.append(main, bottom);
    article.dataset.petState = "stand";
    article.dataset.petFrame = "0";

    const api = window.MFXTAB_workday;
    if (api && typeof api.getSnapshot === "function") {
      applyWorkdaySnapshot(article, api.getSnapshot(new Date()));
    }
  }

  function todoApi() {
    return window.MFXTAB_todo || null;
  }

  function refreshAllTodoCards() {
    boardEl.querySelectorAll('.card[data-type="todo"]').forEach((article) => {
      const listEl = article.querySelector(".todo-list");
      if (listEl) renderTodoList(listEl);
    });
  }

  /**
   * @param {HTMLElement} row
   * @param {HTMLElement} textEl
   * @param {{ id: string; text: string }} item
   * @param {NonNullable<ReturnType<typeof todoApi>>} api
   */
  function beginTodoTextEdit(row, textEl, item, api) {
    if (typeof api.updateText !== "function") return;
    row.classList.add("is-editing");

    const input = document.createElement("input");
    input.type = "text";
    input.className = "todo-row__edit";
    input.value = item.text;
    input.maxLength = 120;
    input.setAttribute("aria-label", "编辑待办");
    textEl.replaceWith(input);
    input.focus();
    input.select();

    let settled = false;
    function finish(save) {
      if (settled) return;
      settled = true;
      const next = input.value.trim();
      if (save && next && next !== item.text) {
        api.updateText(item.id, next);
      }
      refreshAllTodoCards();
    }

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        finish(true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
  }

  function renderTodoList(listEl) {
    const api = todoApi();
    listEl.innerHTML = "";
    if (!api || typeof api.listVisible !== "function") {
      const empty = document.createElement("li");
      empty.className = "todo-empty";
      empty.textContent = "待办模块未加载";
      listEl.appendChild(empty);
      return;
    }

    const items = api.listVisible();
    if (!items.length) {
      const empty = document.createElement("li");
      empty.className = "todo-empty";
      empty.textContent = "暂无待办";
      listEl.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("li");
      row.className = "todo-row" + (item.done ? " is-done" : "");
      row.dataset.id = item.id;

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "todo-row__check";
      check.checked = item.done;
      check.setAttribute("aria-label", "完成");
      check.addEventListener("change", (event) => {
        event.stopPropagation();
        api.toggle(item.id);
        refreshAllTodoCards();
      });

      const body = document.createElement("div");
      body.className = "todo-row__body";

      const text = document.createElement("span");
      text.className = "todo-row__text";
      text.textContent = item.text;
      text.title = "双击编辑";
      text.addEventListener("dblclick", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (row.classList.contains("is-editing")) return;
        beginTodoTextEdit(row, text, item, api);
      });

      const meta = document.createElement("div");
      meta.className = "todo-row__meta";

      if (item.priority && item.priority !== "medium") {
        const badge = document.createElement("span");
        badge.className = `todo-badge is-${item.priority}`;
        badge.textContent = item.priority === "high" ? "高" : "低";
        meta.appendChild(badge);
      }

      const dueInfo =
        typeof api.formatDue === "function" ? api.formatDue(item.due) : null;
      if (dueInfo) {
        const due = document.createElement("span");
        due.className =
          "todo-due" + (dueInfo.overdue ? " is-overdue" : "");
        due.textContent = dueInfo.text;
        meta.appendChild(due);
      }

      body.append(text);
      if (meta.childNodes.length) body.appendChild(meta);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "todo-row__remove";
      removeBtn.setAttribute("aria-label", "删除");
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        api.remove(item.id);
        refreshAllTodoCards();
      });

      row.append(check, body, removeBtn);
      listEl.appendChild(row);
    });
  }

  /** @type {HTMLElement | null} */
  let todoOverlay = null;

  function closeTodoDialog() {
    if (!todoOverlay) return;
    todoOverlay.remove();
    todoOverlay = null;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toIsoDate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function formatIsoZh(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return `${y}年${m}月${d}日`;
  }

  /**
   * 粉彩内联日历，替代原生 date picker。
   * @returns {{ root: HTMLElement; getValue: () => string|null; setValue: (iso: string|null) => void; focus: () => void }}
   */
  function createPastelDatePicker() {
    const root = document.createElement("div");
    root.className = "todo-cal";

    const summary = document.createElement("div");
    summary.className = "todo-cal__summary";

    const head = document.createElement("div");
    head.className = "todo-cal__head";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "todo-cal__nav";
    prevBtn.setAttribute("aria-label", "上一月");
    prevBtn.textContent = "‹";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "todo-cal__nav";
    nextBtn.setAttribute("aria-label", "下一月");
    nextBtn.textContent = "›";

    const monthLabel = document.createElement("div");
    monthLabel.className = "todo-cal__month";

    head.append(prevBtn, monthLabel, nextBtn);

    const week = document.createElement("div");
    week.className = "todo-cal__week";
    week.setAttribute("aria-hidden", "true");
    ["日", "一", "二", "三", "四", "五", "六"].forEach((label) => {
      const cell = document.createElement("span");
      cell.className = "todo-cal__dow";
      cell.textContent = label;
      week.appendChild(cell);
    });

    const grid = document.createElement("div");
    grid.className = "todo-cal__grid";
    grid.setAttribute("role", "grid");

    const foot = document.createElement("div");
    foot.className = "todo-cal__foot";

    const todayBtn = document.createElement("button");
    todayBtn.type = "button";
    todayBtn.className = "todo-cal__chip";
    todayBtn.textContent = "今天";

    const tomorrowBtn = document.createElement("button");
    tomorrowBtn.type = "button";
    tomorrowBtn.className = "todo-cal__chip";
    tomorrowBtn.textContent = "明天";

    foot.append(todayBtn, tomorrowBtn);
    root.append(summary, head, week, grid, foot);

    const now = new Date();
    let viewYear = now.getFullYear();
    let viewMonth = now.getMonth();
    /** @type {string|null} */
    let selected = toIsoDate(now);

    function syncSummary() {
      summary.textContent = selected ? formatIsoZh(selected) : "选择日期";
      summary.classList.toggle("is-empty", !selected);
    }

    function paint() {
      monthLabel.textContent = `${viewYear}年${viewMonth + 1}月`;
      grid.replaceChildren();

      const first = new Date(viewYear, viewMonth, 1);
      const startPad = first.getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const todayIso = toIsoDate(new Date());

      for (let i = 0; i < startPad; i++) {
        const blank = document.createElement("span");
        blank.className = "todo-cal__day is-blank";
        blank.setAttribute("aria-hidden", "true");
        grid.appendChild(blank);
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "todo-cal__day";
        btn.textContent = String(day);
        btn.dataset.iso = iso;
        if (iso === todayIso) btn.classList.add("is-today");
        if (iso === selected) {
          btn.classList.add("is-selected");
          btn.setAttribute("aria-pressed", "true");
        } else {
          btn.setAttribute("aria-pressed", "false");
        }
        btn.addEventListener("click", (event) => {
          event.preventDefault();
          selected = iso;
          syncSummary();
          paint();
        });
        grid.appendChild(btn);
      }

      syncSummary();
    }

    function setValue(iso) {
      if (typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        selected = iso;
        const [y, m] = iso.split("-").map(Number);
        viewYear = y;
        viewMonth = m - 1;
      } else {
        selected = null;
      }
      paint();
    }

    prevBtn.addEventListener("click", (event) => {
      event.preventDefault();
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      paint();
    });

    nextBtn.addEventListener("click", (event) => {
      event.preventDefault();
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      paint();
    });

    todayBtn.addEventListener("click", (event) => {
      event.preventDefault();
      setValue(toIsoDate(new Date()));
    });

    tomorrowBtn.addEventListener("click", (event) => {
      event.preventDefault();
      const d = new Date();
      d.setDate(d.getDate() + 1);
      setValue(toIsoDate(d));
    });

    paint();

    return {
      root,
      getValue: () => selected,
      setValue,
      focus: () => {
        const hit =
          grid.querySelector(".todo-cal__day.is-selected") ||
          grid.querySelector(".todo-cal__day.is-today") ||
          todayBtn;
        if (hit instanceof HTMLElement) hit.focus();
      },
    };
  }

  function openTodoDialog() {
    const api = todoApi();
    if (!api || typeof api.add !== "function") return;
    closeTodoDialog();
    closeMenu();

    const overlay = document.createElement("div");
    overlay.className = "todo-overlay";

    const dialog = document.createElement("div");
    dialog.className = "todo-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "todo-dialog-title");

    const head = document.createElement("div");
    head.className = "todo-dialog__head";

    const title = document.createElement("h3");
    title.id = "todo-dialog-title";
    title.className = "todo-dialog__title";
    title.textContent = "新增待办";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "todo-dialog__close";
    closeBtn.setAttribute("aria-label", "关闭");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => closeTodoDialog());
    head.append(title, closeBtn);

    const form = document.createElement("form");
    form.className = "todo-dialog__form";

    const textLabel = document.createElement("label");
    textLabel.className = "todo-field";
    const textCaption = document.createElement("span");
    textCaption.className = "todo-field__label";
    textCaption.textContent = "事件";
    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.className = "todo-field__input";
    textInput.placeholder = "要做什么？";
    textInput.autocomplete = "off";
    textInput.maxLength = 120;
    textInput.required = true;
    textLabel.append(textCaption, textInput);

    const dueRow = document.createElement("div");
    dueRow.className = "todo-field";
    const dueCaption = document.createElement("span");
    dueCaption.className = "todo-field__label";
    dueCaption.textContent = "时间";

    const dueModeGroup = document.createElement("div");
    dueModeGroup.className = "todo-priority-group";
    dueModeGroup.setAttribute("role", "group");
    dueModeGroup.setAttribute("aria-label", "时间");

    let dueMode = "none"; // none = 无限期, date = 指定日期
    const datePicker = createPastelDatePicker();
    datePicker.root.hidden = true;

    function syncDueMode(opts = {}) {
      dueModeGroup.querySelectorAll(".todo-due-mode-btn").forEach((btn) => {
        const on = btn.dataset.mode === dueMode;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const dated = dueMode === "date";
      datePicker.root.hidden = !dated;
      if (!dated) {
        datePicker.setValue(null);
      } else if (!datePicker.getValue()) {
        datePicker.setValue(toIsoDate(new Date()));
      }
      if (dated && opts.focusDate) datePicker.focus();
    }

    [
      { id: "none", label: "无限期" },
      { id: "date", label: "指定日期" },
    ].forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "todo-priority-btn todo-due-mode-btn";
      btn.dataset.mode = opt.id;
      btn.textContent = opt.label;
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        dueMode = opt.id;
        syncDueMode({ focusDate: opt.id === "date" });
      });
      dueModeGroup.appendChild(btn);
    });
    syncDueMode();
    dueRow.append(dueCaption, dueModeGroup, datePicker.root);

    const priorityRow = document.createElement("div");
    priorityRow.className = "todo-field";
    const priorityCaption = document.createElement("span");
    priorityCaption.className = "todo-field__label";
    priorityCaption.textContent = "优先级";
    const priorityGroup = document.createElement("div");
    priorityGroup.className = "todo-priority-group";
    priorityGroup.setAttribute("role", "group");
    priorityGroup.setAttribute("aria-label", "优先级");

    let selectedPriority = "medium";
    const priorityOptions = [
      { id: "low", label: "低" },
      { id: "medium", label: "中" },
      { id: "high", label: "高" },
    ];

    function syncPriorityButtons() {
      priorityGroup.querySelectorAll(".todo-priority-btn").forEach((btn) => {
        const on = btn.dataset.priority === selectedPriority;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    priorityOptions.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "todo-priority-btn";
      btn.dataset.priority = opt.id;
      btn.textContent = opt.label;
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        selectedPriority = opt.id;
        syncPriorityButtons();
      });
      priorityGroup.appendChild(btn);
    });
    syncPriorityButtons();
    priorityRow.append(priorityCaption, priorityGroup);

    const actions = document.createElement("div");
    actions.className = "todo-dialog__actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "todo-dialog__btn";
    cancelBtn.textContent = "取消";
    cancelBtn.addEventListener("click", () => closeTodoDialog());
    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "todo-dialog__btn is-primary";
    saveBtn.textContent = "添加";
    actions.append(cancelBtn, saveBtn);

    form.append(textLabel, dueRow, priorityRow, actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = textInput.value.trim();
      if (!text) {
        textInput.focus();
        return;
      }
      const picked = datePicker.getValue();
      if (dueMode === "date" && !picked) {
        datePicker.focus();
        return;
      }
      const due = dueMode === "date" && picked ? picked : null;
      api.add({ text, priority: selectedPriority, due });
      closeTodoDialog();
      refreshAllTodoCards();
    });

    dialog.append(head, form);
    overlay.appendChild(dialog);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeTodoDialog();
    });

    document.body.appendChild(overlay);
    todoOverlay = overlay;
    textInput.focus();
  }

  function renderTodoBody(article) {
    const wrap = document.createElement("div");
    wrap.className = "todo-card";

    const list = document.createElement("ul");
    list.className = "todo-list";

    const footer = document.createElement("div");
    footer.className = "todo-footer";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "todo-add-btn";
    addBtn.setAttribute("aria-label", "新增待办");
    addBtn.title = "新增待办";
    addBtn.textContent = "+";
    addBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      openTodoDialog();
    });

    footer.appendChild(addBtn);
    wrap.append(list, footer);
    article.appendChild(wrap);
    renderTodoList(list);
  }

  function launchWarpTabConfig(tabConfig) {
    if (!tabConfig) return;
    window.location.href = `warp://tab_config/${encodeURIComponent(tabConfig)}`;
  }

  function renderWarpBody(article) {
    const wrap = document.createElement("div");
    wrap.className = "warp-card";

    const list = document.createElement("ul");
    list.className = "warp-list";
    list.setAttribute("aria-label", "可运行脚本");

    WARP_SCRIPTS.forEach((item) => {
      const row = document.createElement("li");
      row.className = "warp-row";

      const name = document.createElement("span");
      name.className = "warp-row__name";
      name.textContent = item.name;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "warp-launch-btn";
      btn.textContent = "运行";
      btn.setAttribute("aria-label", `在 Warp 中运行 ${item.name}`);
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        launchWarpTabConfig(item.tabConfig);
      });

      row.append(name, btn);
      list.appendChild(row);
    });

    wrap.appendChild(list);
    article.appendChild(wrap);
  }

  function skillNoteData() {
    const note = window.MFXTAB_SKILL_NOTE;
    if (!note || typeof note !== "object") return null;
    return note;
  }

  function skillNoteSections(note) {
    return (Array.isArray(note?.sections) ? note.sections : []).filter(
      (section) => section && Array.isArray(section.items) && section.items.length
    );
  }

  function renderSkillList(list, section) {
    list.innerHTML = "";
    (section?.items || []).forEach((item) => {
      if (!item || !item.name) return;
      const row = document.createElement("li");
      row.className = "skill-note__item";
      const name = document.createElement("code");
      name.className = "skill-note__name";
      name.textContent = item.name;
      const text = document.createElement("span");
      text.className = "skill-note__text";
      text.textContent = item.text || "";
      row.append(name, text);
      list.appendChild(row);
    });
  }

  function renderSkillBody(article) {
    const note = skillNoteData();
    const wrap = document.createElement("div");
    wrap.className = "skill-note";

    if (!note) {
      const empty = document.createElement("p");
      empty.className = "skill-note__empty";
      empty.textContent = "笔记还没加载上";
      wrap.appendChild(empty);
      article.appendChild(wrap);
      return;
    }

    const sections = skillNoteSections(note);
    if (skillNoteTab >= sections.length) skillNoteTab = 0;

    const head = document.createElement("div");
    head.className = "skill-note__head";

    if (note.lead && note.lead.name) {
      const lead = document.createElement("p");
      lead.className = "skill-note__lead";
      const name = document.createElement("strong");
      name.textContent = note.lead.name;
      lead.appendChild(name);
      if (note.lead.text) {
        lead.appendChild(document.createTextNode(" " + note.lead.text));
      }
      head.appendChild(lead);
    }

    const tabs = document.createElement("div");
    tabs.className = "skill-note__tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "skill 分组");

    const body = document.createElement("div");
    body.className = "skill-note__body";
    const list = document.createElement("ul");
    list.className = "skill-note__list";
    body.appendChild(list);

    function syncTabs() {
      Array.from(tabs.children).forEach((btn, index) => {
        const active = index === skillNoteTab;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderSkillList(list, sections[skillNoteTab]);
      body.scrollTop = 0;
    }

    sections.forEach((section, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "skill-note__tab";
      btn.setAttribute("role", "tab");
      btn.textContent = section.title || `分组 ${index + 1}`;
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        skillNoteTab = index;
        syncTabs();
      });
      tabs.appendChild(btn);
    });

    if (sections.length) head.appendChild(tabs);
    wrap.append(head, body);
    syncTabs();
    article.appendChild(wrap);
  }

  function renderBoard() {
    endDrag();
    closeMenu();
    closeTodoDialog();
    stopWorkdayTimer();
    stopWorkdayPetTimer();
    boardEl.innerHTML = "";

    cards.forEach((card) => {
      const meta = typeMeta(card.type);
      const article = document.createElement("article");
      let extraClass = "";
      if (card.type === "countdown") extraClass = " card--countdown";
      else if (card.type === "hotsearch") extraClass = " card--hotsearch";
      else if (card.type === "workday") extraClass = " card--workday";
      else if (card.type === "todo") extraClass = " card--todo";
      else if (card.type === "warp") extraClass = " card--warp";
      else if (card.type === "skill") extraClass = " card--skill";
      article.className = "card" + extraClass;
      article.dataset.id = card.id;
      article.dataset.type = card.type;
      article.dataset.size = card.size;
      article.setAttribute("aria-label", `${meta.title} ${card.size}`);

      const title = document.createElement("h3");
      title.className = "card__title";
      title.textContent = meta.title;
      article.appendChild(title);

      if (card.type === "countdown") {
        renderCountdownBody(article);
      } else if (card.type === "hotsearch") {
        renderHotsearchBody(article);
      } else if (card.type === "workday") {
        renderWorkdayBody(article);
      } else if (card.type === "todo") {
        renderTodoBody(article);
      } else if (card.type === "warp") {
        renderWarpBody(article);
      } else if (card.type === "skill") {
        renderSkillBody(article);
      } else {
        const body = document.createElement("p");
        body.className = "card__body";
        body.textContent = meta.body;
        article.appendChild(body);
      }

      bindCardDrag(article);
      boardEl.appendChild(article);
    });

    startWorkdayTimerIfNeeded();
  }

  function shouldKeepBrowserMenu(target) {
    if (!(target instanceof Element)) return true;
    if (target.closest(".ctx-menu")) return true;
    if (target.closest(".search, .hero .clock, .hero .date")) return true;
    if (target.closest("a, button, input, textarea, select, label")) return true;
    if (target.closest(".links__item, .link-tile")) return true;
    return false;
  }

  // 空白处（舞台 / 壁纸可见区 / 卡片板空隙）右键；点在卡片上则出卡片菜单
  document.addEventListener("contextmenu", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const card = target.closest(".card");
    if (card && boardEl.contains(card)) {
      event.preventDefault();
      event.stopPropagation();
      openCardMenu(card.dataset.id, event.clientX, event.clientY);
      return;
    }

    if (shouldKeepBrowserMenu(target)) return;

    event.preventDefault();
    event.stopPropagation();
    openBoardMenu(event.clientX, event.clientY);
  });

  document.addEventListener("pointerdown", (event) => {
    if (!menuEl) return;
    if (event.target instanceof Node && menuEl.contains(event.target)) return;
    closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      closeTodoDialog();
      return;
    }

    // ⌥1–⌥4 切换工作区（避开浏览器 ⌘1 切标签）；输入框内不拦截
    if (event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      const keys = WORKSPACE_META.map((w) => w.key);
      const digit = /^Digit([1-9])$/.exec(event.code);
      const key = keys.includes(event.key)
        ? event.key
        : digit && keys.includes(digit[1])
          ? digit[1]
          : "";
      if (!key) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      const meta = WORKSPACE_META.find((w) => w.key === key);
      if (!meta) return;
      event.preventDefault();
      setActiveWorkspace(meta.id);
    }
  });

  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("resize", () => closeMenu());
  window.addEventListener("scroll", () => closeMenu(), true);

  loadState();
  renderWorkspaceTabs();
  renderBoard();
})();
