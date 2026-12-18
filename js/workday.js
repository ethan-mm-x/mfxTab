(function () {
  "use strict";

  const WORK_START = { h: 9, m: 0, s: 0 };
  const WORK_END = { h: 17, m: 30, s: 0 };
  const PAYDAY = 15;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatClock(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function atTime(date, h, m, s) {
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      h,
      m,
      s || 0,
      0
    );
  }

  function isWeekend(date) {
    const day = date.getDay();
    return day === 0 || day === 6;
  }

  function daysUntilFriday(now) {
    const today = startOfDay(now);
    const dow = today.getDay(); // 0 Sun .. 5 Fri .. 6 Sat
    const delta = dow <= 5 ? 5 - dow : 6; // Sat -> next Fri = 6
    return delta;
  }

  function paydayInMonth(year, monthIndex) {
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const day = Math.min(PAYDAY, lastDay);
    return new Date(year, monthIndex, day);
  }

  function daysUntilPayday(now) {
    const today = startOfDay(now);
    let pay = paydayInMonth(today.getFullYear(), today.getMonth());
    if (pay.getTime() < today.getTime()) {
      const nextMonth = today.getMonth() + 1;
      const year = today.getFullYear() + (nextMonth > 11 ? 1 : 0);
      const month = nextMonth % 12;
      pay = paydayInMonth(year, month);
    }
    return Math.round((pay.getTime() - today.getTime()) / 86400000);
  }

  function asDate(now) {
    if (now && typeof now.getTime === "function" && !Number.isNaN(now.getTime())) {
      return now;
    }
    return new Date();
  }

  /**
   * @param {Date} [now]
   */
  function getSnapshot(now) {
    const t = asDate(now);

    if (isWeekend(t)) {
      return {
        phase: "rest",
        label: "休息中",
        remainMs: 0,
        clock: "00:00:00",
        paydayDays: daysUntilPayday(t),
        fridayDays: daysUntilFriday(t),
      };
    }

    const end = atTime(t, WORK_END.h, WORK_END.m, WORK_END.s);
    if (t.getTime() >= end.getTime()) {
      return {
        phase: "off",
        label: "已下班",
        remainMs: 0,
        clock: "00:00:00",
        paydayDays: daysUntilPayday(t),
        fridayDays: daysUntilFriday(t),
      };
    }

    const remainMs = end.getTime() - t.getTime();
    return {
      phase: "working",
      label: "下班还有",
      remainMs,
      clock: formatClock(remainMs),
      paydayDays: daysUntilPayday(t),
      fridayDays: daysUntilFriday(t),
    };
  }

  window.MFXTAB_workday = {
    WORK_START,
    WORK_END,
    PAYDAY,
    getSnapshot,
  };
})();
