/** @typedef {{ id: string; name: string; glyph: string }} Category */
/** @typedef {{ id: string; name: string; url: string; category: string; color?: [string, string] }} QuickLink */

/** @type {Category[]} */
window.MFXTAB_CATEGORIES = [
  { id: "常用", name: "常用", glyph: "常" },
  { id: "工作", name: "工作", glyph: "工" },
  { id: "学习", name: "学习", glyph: "学" },
  { id: "娱乐", name: "娱乐", glyph: "乐" },
];

/** @type {QuickLink[]} */
window.MFXTAB_LINKS = [
  {
    id: "baidu",
    name: "百度",
    url: "https://www.baidu.com/",
    category: "常用",
    color: ["#cfe8ff", "#5b9cf5"],
  },
  {
    id: "bilibili",
    name: "哔哩哔哩",
    url: "https://www.bilibili.com/",
    category: "娱乐",
    color: ["#ffd0dc", "#fb7299"],
  },
  {
    id: "zhihu",
    name: "知乎",
    url: "https://www.zhihu.com/",
    category: "学习",
    color: ["#cfe4ff", "#0084ff"],
  },
  {
    id: "github",
    name: "GitHub",
    url: "https://github.com/",
    category: "工作",
    color: ["#e8e8e8", "#8a8a8a"],
  },
  {
    id: "notion",
    name: "Notion",
    url: "https://www.notion.so/",
    category: "工作",
    color: ["#f0f0f0", "#a8a8a8"],
  },
  {
    id: "douban",
    name: "豆瓣",
    url: "https://www.douban.com/",
    category: "娱乐",
    color: ["#d8f0c8", "#00b51d"],
  },
  {
    id: "juejin",
    name: "掘金",
    url: "https://juejin.cn/",
    category: "学习",
    color: ["#cfe8ff", "#1e80ff"],
  },
  {
    id: "weibo",
    name: "微博",
    url: "https://weibo.com/",
    category: "常用",
    color: ["#ffd4c8", "#ff8200"],
  },
  {
    id: "translate",
    name: "翻译",
    url: "https://fanyi.baidu.com/",
    category: "学习",
    color: ["#d4ecff", "#4e6ef2"],
  },
  {
    id: "maps",
    name: "地图",
    url: "https://map.baidu.com/",
    category: "常用",
    color: ["#d8f5d0", "#34a853"],
  },
  {
    id: "mail",
    name: "邮箱",
    url: "https://mail.qq.com/",
    category: "工作",
    color: ["#dce8ff", "#2684ff"],
  },
  {
    id: "music",
    name: "网易云",
    url: "https://music.163.com/",
    category: "娱乐",
    color: ["#ffd0d0", "#ec4141"],
  },
];
