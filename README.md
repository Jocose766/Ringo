# Ringo · 摄影布光工作台

在三维影棚中摆放灯具、调整机位，实时查看光影变化。拍下快照对比不同方案，或导出灯位图用于现场布光。

[打开工作台](https://ringo-lighting-studio.autumncider128.chatgpt.site/) · [中文操作指南](docs/快速上手.md) · [版本发布](https://github.com/Jocose766/Ringo/releases)

## 许可

从 v1.0.1 起，Ringo 原创代码采用 [GNU GPL 第 3 版](LICENSE)（GPL-3.0-only）。分发修改后的程序时，请按该许可提供相应源代码并保留版权和许可声明。第三方库、头部扫描模型及纹理仍按[各自的许可](THIRD_PARTY_NOTICES.md)使用。

## 主要功能

- 独立的三维影棚、相机实时预览和俯视灯位图，支持选中及拖动对象。
- 8 套灯组预设，依次为经典三点、单灯侧光、杂志美妆、直闪杂志、洁净高调、色彩杂志、逆光轮廓、低调分割。
- 8 种控光附件，支持色片、投影图案、单灯预览和相对直射量估算。
- 可编辑人物、服饰与姿势，影棚尺寸、背景、地面及道具。
- 传感器、焦距、光圈、快门、ISO、白平衡、ND、曝光补偿、深度图景深与 RGB 直方图。
- 方案 JSON、自动保存、撤销重做、快照对照、JPG 导出和 A4 灯位图打印。

## 开发和验证

使用 Node 22.13+（22.x）、npm。初次开发安装依赖需要网络。成品不依赖服务器、外部 CDN 或账号。

```sh
npm ci
npm run dev
npm run lint
npm test
npm audit --package-lock-only
npm run portable
```

GitHub Actions 在每次推送、提交合并请求和每周一检查锁文件中的依赖安全告警。

最后一条命令会先运行 TypeScript 检查，再生成普通网页 dist/index.html 和内联全部资源的 dist/Ringo.html。打包时的体积提示来自 Three.js、模型与图片内联。不要单独移动 dist/index.html。使用单文件版请复制 dist/Ringo.html。

已安装 Python Playwright 和 Chromium 时，可运行 `python tests/offline.py`。测试将单文件 HTML 送入断网浏览器的本地测试地址，并检查有没有额外网络请求。安装 Poppler 的 `pdfinfo` 和 `pdftotext` 后，还会检查满载灯位图的 A4 页数和文字。它不覆盖 Mac 的 Finder、Safari、本机文件权限或 Intel GPU 的帧率。

## 代码

- src/domain 负责场景、曝光、测光和方案校验，src/state 管理历史和本地保存。
- src/scene 使用一个按需渲染的 Three.js WebGL 上下文，分别生成摄影和编辑视图。
- src/app 负责面板、拖动地图、打印和快照。scripts/portable.mjs 将构建结果和许可合并成一个文件。
- [第三方说明](THIRD_PARTY_NOTICES.md) 包含扫描头模来源和依赖许可。
- [初始开发记录](docs/development.md) 和 [0.1 原型记录](docs/prototype.md) 仅描述历史版本。

## Sites 网站发布

构建根目录为 Ringo 仓库根目录。使用 Node 22 在此运行 `npm ci` 和 `npm run site`。后者只生成在线工作台、使用指南和许可信息。独立的离线包由 `npm run portable` 生成，不包含在站点中。站点 ID 和发布目录由根目录的 `.openai/hosting.json` 指定。发布包仅包含该配置文件和 `dist/`。不要把 Git 工作目录作为静态网页目录。

Sites 使用独立的托管 Git 仓库。发布时将 Ringo 根目录的源码树同步到该仓库，再保存版本并部署。GitHub 推送本身不会自动发布网站。在线工作台使用每个浏览器自己的本地存储，站点不保存访客的项目。
