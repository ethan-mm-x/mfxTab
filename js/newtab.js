(function () {
  "use strict";

  const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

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
        activeCategory = cat.id;
        renderNav();
        renderLinks();
      });

      navEl.appendChild(btn);
    });
  }

  function renderLinks() {
    const filtered = links.filter((item) => item.category === activeCategory);
    const cat = categories.find((c) => c.id === activeCategory);
    titleEl.textContent = cat?.name || activeCategory;
    hintEl.textContent = filtered.length ? `${filtered.length} 个快捷入口` : "暂无链接";

    gridEl.innerHTML = "";
    filtered.forEach((item) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "link-tile";
      a.href = item.url;
      a.rel = "noopener noreferrer";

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

      a.append(icon, name);
      li.appendChild(a);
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

  tick();
  renderNav();
  renderLinks();
  setInterval(tick, 1000);
})();
