/**
 * 2027 年放假安排（静态内置，按国务院办公厅公布区间维护；不调接口）
 * start/end 为闭区间 ISO 日期 YYYY-MM-DD
 */
(function () {
  "use strict";

  /** @typedef {{ id: string; name: string; start: string; end: string }} Holiday */

  /** @type {Holiday[]} */
  window.MFXTAB_HOLIDAYS = [
    { id: "nyd-2027", name: "元旦", start: "2027-01-01", end: "2027-01-03" },
    { id: "cny-2027", name: "春节", start: "2027-02-05", end: "2027-02-13" },
    { id: "qm-2027", name: "清明节", start: "2027-04-03", end: "2027-04-05" },
    { id: "labor-2027", name: "劳动节", start: "2027-05-01", end: "2027-05-05" },
    { id: "dragon-2027", name: "端午节", start: "2027-06-09", end: "2027-06-09" },
    { id: "moon-2027", name: "中秋节", start: "2027-09-15", end: "2027-09-15" },
    { id: "nd-2027", name: "国庆节", start: "2027-10-01", end: "2027-10-07" },
  ];

  function parseDay(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function startOfToday(now) {
    const t = now || new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }

  function diffDays(fromDate, toDate) {
    const ms = toDate.getTime() - fromDate.getTime();
    return Math.round(ms / 86400000);
  }

  function formatRange(startIso, endIso) {
    const s = parseDay(startIso);
    const e = parseDay(endIso);
    return `${s.getMonth() + 1}.${s.getDate()}-${e.getMonth() + 1}.${e.getDate()}`;
  }

  /**
   * 取今天起（含当天开始）接下来的 limit 个假日，并附带剩余天数与展示用日期串。
   * @param {Date} [now]
   * @param {number} [limit]
   */
  function getUpcomingHolidays(now, limit) {
    const today = startOfToday(now);
    const max = typeof limit === "number" ? limit : 3;
    const list = Array.isArray(window.MFXTAB_HOLIDAYS) ? window.MFXTAB_HOLIDAYS : [];

    return list
      .map((h) => {
        const start = parseDay(h.start);
        return {
          id: h.id,
          name: h.name,
          start: h.start,
          end: h.end,
          rangeLabel: formatRange(h.start, h.end),
          daysLeft: diffDays(today, start),
          startDate: start,
        };
      })
      .filter((h) => h.daysLeft >= 0)
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, max)
      .map(({ startDate, ...rest }) => rest);
  }

  window.MFXTAB_getUpcomingHolidays = getUpcomingHolidays;
})();
