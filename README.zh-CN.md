# ThumbLab（封测实验室）

<p align="center">
  <strong>多平台封面版式与安全区检查 · Layout &amp; Safe-Zone Check</strong><br/>
  根据八种模拟信息流中的安全区遮挡、可读性和对比度做启发式评分。分数不能预测真实曝光量或点击率（CTR），也不代表点击率会提升。
</p>

<p align="center">
  <a href="https://xixihhhh.github.io/thumblab/?lang=zh"><strong>在线打开离线桌面版 (PWA)</strong></a> ·
  <a href="./README.md"><strong>English README</strong></a> ·
  <a href="#cli-与-mcp-使用指南"><strong>CLI 与 MCP 服务</strong></a> ·
  <a href="https://github.com/xixihhhh/thumblab/releases"><strong>版本发布</strong></a>
</p>

<p align="center">
  <img src="./docs/assets/demo.gif" alt="ThumbLab 多平台信息流模拟、安全区遮挡检测、120px 眯眼测试与封面合成演示" width="100%" />
</p>

---

## 为什么做 ThumbLab？

发布前先看时长角标会不会挡住标题，竖版裁切会不会切掉主体，深色封面的边缘能不能和背景区分开。

**ThumbLab（封测实验室）** 用纯 TypeScript 确定性视觉算法在本地浏览器内存（或 Node.js CLI / MCP）中毫秒级完成检测，**所有图片与视频绝不上传任何云端服务器**。

### 核心能力

1. **八种信息流与遮挡模拟**
   - **Twitch 回放**（`twitch-vod`，16:9，左上时长、左下观看数和底部进度条）
   - **YouTube Shorts 网格**（`youtube-shorts`，9:16，右上菜单、底部标题渐变和观看数）
   - **YouTube 首页推荐流**（`16:9` 深浅模式、右下角时长角标、右上角悬停按钮、底边进度条）
   - **B站双列推荐流**（`16:10` 底部播放量/弹幕/时长栏、右上角角标、双行标题截断实测）
   - **小红书双列瀑布流**（`3:4` 竖版封面、右上角多图/视频角标、底部指示点接缝与作者点赞栏）
   - **抖音主页三列网格**（`3:4` 裁切、左下角点赞角标、左上角置顶/合集标）
   - **TikTok / Reels / Shorts**（`9:16` 全屏手机框、右侧互动按钮栏、底部 23% 账号文案与音乐盲区）
   - **微信公众号双尺寸封面**（`2.35:1` 头条标题遮罩 + 中间 `1:1` 转发卡片裁切同步预览）
   - **模拟信息流**里有 8 张示例卡片，可用来对比封面。卡片的标题、播放量等都是虚构示例。

2. **封面安全区遮挡与可读性检查**
   - **安全区遮挡量化分析**：基于 Sobel 边缘梯度与高对比度笔画跃迁密度，精确报告每个平台盲区的遮挡风险百分比（如：`28% 高对比度视觉细节落入 YouTube 右下角时长角标遮挡区`）。
   - **120px 手机眯眼测试**：下采样至 120px 并施加高斯模糊，模拟手机快速滑屏的首眼辨识度，量化视觉焦点反差、主体分离度与香农杂乱度熵值。
   - **WCAG 2.1 对比度与防融边检测**：同时评估前景文字对比度与封面外框在深色模式 (`#0F0F0F`) / 浅色模式 (`#FFFFFF`) 下的边缘分离度。
   - **版式得分（0–100）与评级（`S/A/B/C/D`）** 可辅助调整封面。A/B/C 排名只比较静态图片，没有投放给真实观众。分差只反映版式差异。

3. **内置多比例封面合成器 + 本地视频清晰度峰值抽帧**
   - 支持拖入图片或本地视频（`MP4/WebM/MOV`），基于拉普拉斯方差自动挑选最不糊的清晰度峰值帧。
   - 拖动构图、暗房轮廓光、防融边细框、压角暗晕、背景景深虚化、5 套 2026 编辑部中英安全区标题预设、标注框与指示箭头，**一键打包导出 `16:9` + `3:4` + `9:16` PNG**。

4. **封面 A/B/C 同屏对决模式 & 一键导出 `1200×675` 对决裁决卡 PNG**
   - 拖入或 `Cmd+V` 粘贴 2–3 张候选封面（`A`、`B`、可选 `C`），支持单平台或八种信息流同步打分排名，展示精确分差徽章（`领先 B +14 分`）、各维度单项胜出高亮（安全区 / 眯眼 / WCAG / 深色防融边）与 **WINNER 胜出徽章**，一键导出适合团队评审的 `1200×675` A/B 对决裁决图 PNG。

5. **专业视觉模拟器：灰度明度（Rec.709）+ 色盲视觉检验**
   - 在模拟信息流与眯眼体检工作台内一键实时切换 **正常 / 灰度明度 / 绿色盲 (Deuteranopia) / 红色盲 (Protanopia) / 蓝色盲 (Tritanopia)**，采用严格线性 RGB Viénot/Brettel 矩阵。

6. **一键导出可分享安全区体检报告图 PNG、浏览器外部请求记录与移动端 390px 体验**
   - 在体检面板一键点击 **「导出体检报告图 PNG」**，本地生成 `1200×675` 暗房质感报告卡片（含安全区遮挡框、版式评级、120px 眯眼/WCAG 指标与八种信息流评分条）。
   - 在顶栏查看浏览器观测到的外部资源请求次数。该数字不能测量上传流量，文件在本机处理。
   - 自动识别浏览器语言（`EN / 中文`），手机端支持横向滑选八种信息流栏与底部单手切换，访问 [xixihhhh.github.io/thumblab/?lang=zh](https://xixihhhh.github.io/thumblab/?lang=zh) 即可离线秒开。

---

## CLI 与 MCP 使用指南

v0.4.0 命令行和旧截图里的 `CTR Readiness` 等标签均指版式得分。示例标题仅作排版展示，真实曝光和点击数据请以平台后台为准。

```bash
# 多平台命令行体检
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.png --platform youtube,bilibili,xiaohongshu,douyin

# CLI 和 MCP 可直接读取本地 WebP、AVIF、PNG、JPEG，解码器随依赖安装，无需联网或本机编译
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.avif --platform twitch-vod,youtube-shorts --json

# A/B 或 A/B/C 候选封面同屏量化对决（支持单平台或八种信息流综合排名）
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab compare cover-a.png cover-b.png [cover-c.png] --platform all
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab compare --samples before,after --platform youtube --json

# CI/自动化质检门禁（低于 80 分或安全区失败自动退出码 1）
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.png --platform youtube,bilibili --min-score 80 --fail-on-occlusion --json

# 无需准备图片，直接体验内置反面教材 vs 优化范例
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit --sample before --platform youtube,bilibili
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit --sample after --platform all

# 导出可视化安全区遮挡透视图（PNG / SVG）
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab render cover.png --platform bilibili --out bili-safezone.png
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab render cover.png --platform wechat --out wechat-safezone.svg
```

### 接入 AI Agent（Stdio MCP）

```json
{
  "mcpServers": {
    "thumblab": {
      "command": "npx",
      "args": [
        "-y",
        "--package",
        "https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz",
        "thumblab",
        "mcp"
      ]
    }
  }
}
```

提供三个标准 MCP 工具：`audit_thumbnail`（返回八种信息流的版式与安全区检查 JSON）、`compare_thumbnails`（A/B/C 多候选封面量化对决排名与维度分差）与 `render_safezone_report`（生成安全区 SVG/PNG/Markdown 诊断报告）。

---

## 本地开发

```bash
git clone https://github.com/xixihhhh/thumblab.git
cd thumblab
npm install
npm run typecheck && npm run build && npm test
```

## 开源协议

[MIT License](./LICENSE) © 2026 [xixihhhh](https://github.com/xixihhhh)
