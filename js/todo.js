(function () {
  "use strict";

  const STORAGE_KEY = "mfxTab.todos.v1";
  const PRIORITIES = ["low", "medium", "high"];
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

  function uid() {
    return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizePriority(value) {
    if (value === "high" || value === "low" || value === "medium") return value;
    if (value === "normal") return "medium";
    return "medium";
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function parseDue(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (
      dt.getFullYear() !== y ||
      dt.getMonth() !== m - 1 ||
      dt.getDate() !== d
    ) {
      return null;
    }
    return dt;
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (typeof raw.id !== "string" || !raw.id) return null;
    const text = typeof raw.text === "string" ? raw.text.trim() : "";
    if (!text) return null;
    const due =
      typeof raw.due === "string" && parseDue(raw.due) ? raw.due : null;
    return {
      id: raw.id,
      text,
      done: Boolean(raw.done),
      priority: normalizePriority(raw.priority),
      due,
      createdAt:
        typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt)
          ? raw.createdAt
          : Date.now(),
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed?.items)
        ? parsed.items
        : Array.isArray(parsed)
          ? parsed
          : [];
      return list.map(normalizeItem).filter(Boolean);
    } catch {
      return [];
    }
  }

  function save(list) {
    const items = Array.isArray(list)
      ? list.map(normalizeItem).filter(Boolean)
      : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ items }));
    return items;
  }

  function add(input) {
    const text =
      input && typeof input.text === "string" ? input.text.trim() : "";
    if (!text) return null;
    const priority = normalizePriority(input && input.priority);
    let due = null;
    if (input && typeof input.due === "string" && input.due) {
      due = parseDue(input.due) ? input.due : null;
    }
    const item = {
      id: uid(),
      text,
      done: false,
      priority,
      due,
      createdAt: Date.now(),
    };
    const list = load();
    list.push(item);
    save(list);
    return item;
  }

  function toggle(id) {
    const list = load();
    const item = list.find((t) => t.id === id);
    if (!item) return null;
    item.done = !item.done;
    save(list);
    return item;
  }

  function remove(id) {
    const next = load().filter((t) => t.id !== id);
    save(next);
    return next;
  }

  function updateText(id, nextText) {
    const text = typeof nextText === "string" ? nextText.trim() : "";
    if (!text) return null;
    const list = load();
    const item = list.find((t) => t.id === id);
    if (!item) return null;
    if (item.text === text) return item;
    item.text = text;
    save(list);
    return item;
  }

  function dueSortKey(due) {
    if (!due) return Number.POSITIVE_INFINITY;
    const dt = parseDue(due);
    return dt ? dt.getTime() : Number.POSITIVE_INFINITY;
  }

  function listVisible() {
    return load().slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pa = PRIORITY_RANK[a.priority] ?? 1;
      const pb = PRIORITY_RANK[b.priority] ?? 1;
      if (pa !== pb) return pa - pb;
      const da = dueSortKey(a.due);
      const db = dueSortKey(b.due);
      if (da !== db) return da - db;
      return a.createdAt - b.createdAt;
    });
  }

  /**
   * @param {string|null} due
   * @param {Date} [now]
   * @returns {{ text: string; overdue: boolean } | null}
   */
  function formatDue(due, now) {
    const dt = parseDue(due);
    if (!dt) return null;
    const today = startOfDay(now instanceof Date ? now : new Date());
    const diff = Math.round((dt.getTime() - today.getTime()) / 86400000);
    if (diff < 0) return { text: "已过期", overdue: true };
    if (diff === 0) return { text: "今天", overdue: false };
    if (diff === 1) return { text: "明天", overdue: false };
    return { text: `${diff}天后`, overdue: false };
  }

  window.MFXTAB_todo = {
    PRIORITIES,
    load,
    save,
    add,
    toggle,
    remove,
    updateText,
    listVisible,
    formatDue,
    normalizePriority,
  };
})();
