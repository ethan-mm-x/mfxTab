# mfxTab

简洁大气的 Chrome **新标签页**扩展（Manifest V3）。打开新标签即可看到时钟、百度搜索、分类侧栏、快捷链接网格，以及天气 / 倒计时 / 备忘等小组件占位。

v1 定位是可用的脚手架，不是完整 iTab 复刻。

## 功能概览

- 覆盖 Chrome 新标签页（`chrome_url_overrides.newtab`）
- 大号时钟与中文日期
- 百度搜索（支持直接输入网址跳转）
- 快捷链接网格（可拖拽排序）
- 工作区：日常 / 资讯 / 脚本 / skill（`⌥1` / `⌥2` / `⌥3` / `⌥4`）
- 天气 / 倒计时 / 备忘占位卡片
- 「脚本」工作区（3×2 列表卡）可通过 Warp Tab Config 调起本机 Warp 查看后端日志
- 「skill」工作区放 Matt skill 日常笔记；记不清用哪个时先看最上方的 `/ask-matt`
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
│   ├── skills.js      # Matt skill 日常笔记
│   ├── newtab.js      # 时钟、搜索、链接拖拽
│   └── cards.js       # 可变尺寸卡片网格与右键菜单
├── scripts/
│   ├── deploy-ctr.sh             # 连接器 146/151 前后端部署（命令行）
│   ├── logs-ctr.sh               # 查看后端 ctr 日志
│   └── warp/                     # Warp Tab Config 样例（需复制到 ~/.warp/tab_configs/）
├── icons/
│   ├── icon16/48/128  # 扩展图标
│   └── sites/         # 站点图标
└── README.md
```

## 试用：从新标签页调起 Warp 跑脚本

Chrome 扩展不能直接执行本机 shell。做法是打开 Warp 的 `warp://tab_config/...` 深链，由预置的 Tab Config 去跑命令。

1. 本机已安装 [Warp](https://www.warp.dev/)
2. 复制 Tab Config（若目录不存在先创建）：

```bash
mkdir -p ~/.warp/tab_configs
cp scripts/warp/*.toml ~/.warp/tab_configs/
chmod +x scripts/deploy-ctr.sh scripts/logs-ctr.sh
```

3. 在 `chrome://extensions` 刷新 mfxTab，打开新标签页
4. 点顶部工作区 **脚本**（或 `⌥3`）→ 列表右侧 **运行**
5. 首次 Chrome 可能询问是否打开 Warp；确认后进入对应终端流程

脚本列表：「查看后端日志」。

- 日志：选目标机（146 / 151）→ 行数（默认 100）→ `docker logs -f ctr -n <N>`，Ctrl+C 结束。
- 前后端部署仍可用命令行：`bash scripts/deploy-ctr.sh fe` / `bash scripts/deploy-ctr.sh be`。

若仓库不在 `~/study/mfxTab`，先改 `~/.warp/tab_configs/*.toml` 里的 `directory` 再点按钮。

## 本地开发

无需安装依赖。用编辑器改 HTML / CSS / JS，在 `chrome://extensions` 刷新扩展后验证即可。

自定义快捷链接：编辑 `js/data.js` 中的 `MFXTAB_LINKS`。

## 许可

MIT
