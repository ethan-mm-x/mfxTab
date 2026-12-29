(function () {
  "use strict";

  /** @typedef {{ id: string; name: string; desc: string; keys: string[] }} Shortcut */

  /** @type {Shortcut[]} */
  window.MFXTAB_SHORTCUTS = [
    { id: "cursor", name: "Cursor", desc: "显示用量", keys: ["⌘", ","] },
    { id: "grok-bot", name: "Grok Bot", desc: "快速聊天", keys: ["⌘", "⌃"] },
    { id: "raycast", name: "Raycast", desc: "调起", keys: ["⌘", "⌥"] },
    { id: "ime", name: "输入法", desc: "调起", keys: ["⌘", "Win"] },
    { id: "keyboard-battery", name: "键盘", desc: "查询电量", keys: ["Fn", "Y"] },
    { id: "sidebar", name: "侧边栏", desc: "隐藏", keys: ["⌘", "B"] },
  ];
})();
