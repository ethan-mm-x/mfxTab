(function () {
  "use strict";

  const API_BASE = "https://hot-api.liiiu.cn";
  const CACHE_KEY = "mfxTab.hotsearch.v1";
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const LIMIT = 40;

  const SOURCES = [
    { id: "baidu", label: "百度" },
    { id: "weibo", label: "微博" },
    { id: "douyin", label: "抖音" },
    { id: "github", label: "GitHub" },
  ];

  /** @type {Record<string, { fetchedAt: number; items: ReturnType<typeof normalizeItem>[] }>} */
  const memory = Object.create(null);

  /** @type {Record<string, Promise<{ items: ReturnType<typeof normalizeItem>[] }>>} */
  const inflight = Object.create(null);

  function isValidSource(id) {
    return SOURCES.some((s) => s.id === id);
  }

  function parseHot(raw) {
    if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
      return raw;
    }
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const wan = trimmed.match(/^([\d.]+)\s*万$/);
      if (wan) {
        const n = Number(wan[1]);
        return Number.isFinite(n) ? n * 10000 : null;
      }
      const digits = trimmed.replace(/,/g, "").match(/[\d.]+/);
      if (digits) {
        const n = Number(digits[0]);
        return Number.isFinite(n) ? n : null;
      }
    }
    return null;
  }

  function normalizeItem(raw, index) {
    if (!raw || typeof raw !== "object") return null;
    let title = typeof raw.title === "string" ? raw.title.trim() : "";
    const owner = typeof raw.owner === "string" ? raw.owner.trim() : "";
    const repo = typeof raw.repo === "string" ? raw.repo.trim() : "";
    if (owner && repo) {
      title = `${owner}/${repo}`;
    } else if (owner && title) {
      title = `${owner}/${title}`;
    }
    if (!title) return null;

    const url =
      (typeof raw.url === "string" && raw.url) ||
      (typeof raw.mobileUrl === "string" && raw.mobileUrl) ||
      "";

    const desc = typeof raw.desc === "string" ? raw.desc.trim() : "";

    let hot = parseHot(raw.hot);
    if (hot == null) hot = parseHot(raw.hotValue);
    if (hot == null) hot = parseHot(raw.stars);
    if (hot == null && typeof raw.desc === "string") {
      // 避免把长描述误当成热度；只认短数字串
      if (raw.desc.length <= 16) hot = parseHot(raw.desc);
    }

    return {
      rank: index + 1,
      title,
      desc,
      hot,
      url,
    };
  }

  function formatHot(hot) {
    if (hot == null || !Number.isFinite(hot)) return "—";
    if (hot >= 10000) {
      const wan = hot / 10000;
      const text = wan >= 100 ? wan.toFixed(0) : wan.toFixed(1);
      return `${text.replace(/\.0$/, "")}万`;
    }
    return String(Math.round(hot));
  }

  function readDiskCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeDiskCache(store) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(store));
    } catch {
      /* quota / private mode */
    }
  }

  function cacheFresh(entry) {
    return (
      entry &&
      typeof entry.fetchedAt === "number" &&
      Array.isArray(entry.items) &&
      Date.now() - entry.fetchedAt < CACHE_TTL_MS
    );
  }

  async function fetchRemote(sourceId) {
    const res = await fetch(
      `${API_BASE}/${encodeURIComponent(sourceId)}?limit=${LIMIT}`,
      { credentials: "omit" }
    );
    if (!res.ok) {
      throw new Error(`热搜接口异常（${res.status}）`);
    }
    const json = await res.json();
    if (!json || json.code !== 200 || !Array.isArray(json.data)) {
      throw new Error("热搜数据格式错误");
    }
    const items = json.data.map(normalizeItem).filter(Boolean);
    return items;
  }

  /**
   * @param {string} sourceId
   * @returns {Promise<{ items: { rank: number; title: string; desc: string; hot: number|null; url: string }[]; fromCache: boolean }>}
   */
  async function fetchSource(sourceId) {
    if (!isValidSource(sourceId)) {
      throw new Error("未知热搜平台");
    }

    if (cacheFresh(memory[sourceId])) {
      return { items: memory[sourceId].items, fromCache: true };
    }

    const disk = readDiskCache();
    if (cacheFresh(disk[sourceId])) {
      memory[sourceId] = disk[sourceId];
      return { items: disk[sourceId].items, fromCache: true };
    }

    if (inflight[sourceId]) {
      const shared = await inflight[sourceId];
      return { items: shared.items, fromCache: false };
    }

    inflight[sourceId] = (async () => {
      const items = await fetchRemote(sourceId);
      const entry = { fetchedAt: Date.now(), items };
      memory[sourceId] = entry;
      const store = readDiskCache();
      store[sourceId] = entry;
      writeDiskCache(store);
      return { items };
    })();

    try {
      const result = await inflight[sourceId];
      return { items: result.items, fromCache: false };
    } finally {
      delete inflight[sourceId];
    }
  }

  window.MFXTAB_hotsearch = {
    SOURCES,
    fetchSource,
    formatHot,
    isValidSource,
  };
})();
