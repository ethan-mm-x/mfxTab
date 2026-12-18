# mfxTab

简洁大气的 Chrome **新标签页**扩展（Manifest V3）。打开新标签即可看到时钟、百度搜索、分类侧栏、快捷链接网格，以及天气 / 倒计时 / 备忘等小组件占位。

v1 定位是可用的脚手架，不是完整 iTab 复刻。

## 功能概览

- 覆盖 Chrome 新标签页（`chrome_url_overrides.newtab`）
- 大号时钟与中文日期
- 百度搜索（支持直接输入网址跳转）
- 快捷链接网格（可拖拽排序）
- 天气 / 倒计时 / 备忘占位卡片
- 壁纸全屏背景 + 粉米色轻玻璃 UI
- 静态 HTML / CSS / JS，无构建步骤，可直接加载

## 在 Chrome 中加载（开发者模式）

1. 打开 Chrome，访问 `chrome://extensions`
2. 右上角打开 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本仓库根目录（包含 `manifest.json` 的文件夹）
5. 新建一个标签页，即可看到 mfxTab

如需更新代码：保存文件后，在扩展管理页点击 mfxTab 的 **刷新**，再新开标签页即可。

## 项目结构

```text
mfxTab/
├── manifest.json      # Chrome MV3 清单
├── newtab.html        # 新标签页入口
├── css/
│   └── newtab.css     # 页面样式与氛围背景
├── images/
│   └── wallpaper.jpg  # 新标签页壁纸
├── js/
│   ├── data.js        # 默认快捷链接数据
│   ├── holidays.js    # 静态放假安排与即将到来的假日
│   ├── newtab.js      # 时钟、搜索、链接拖拽
│   └── cards.js       # 可变尺寸卡片网格与右键菜单
├── icons/
│   ├── icon16/48/128  # 扩展图标
│   └── sites/         # 站点图标
└── README.md
```

## 本地开发

无需安装依赖。用编辑器改 HTML / CSS / JS，在 `chrome://extensions` 刷新扩展后验证即可。

自定义快捷链接：编辑 `js/data.js` 中的 `MFXTAB_LINKS`。

## 许可

MIT
