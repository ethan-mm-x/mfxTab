(function () {
  "use strict";

  /** @typedef {{ id: string; name: string; desc: string; keys: string[] }} Shortcut */

  /** @type {Shortcut[]} */
  window.MFXTAB_SHORTCUTS = [
    { id: "cursor", name: "Cursor", desc: "显示用量", keys: ["⌘", ","] },
    { id: "codex", name: "Codex", desc: "快速聊天", keys: ["⌘", "⌃"] },
    { id: "raycast", name: "Raycast", desc: "调起", keys: ["⌘", "⌥"] },
    { id: "ime", name: "输入法", desc: "调起", keys: ["⌘", "Win"] },
  ];
})();
