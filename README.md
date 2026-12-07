# 仇文雨 · 作品集

双击 `index.html` 或 `portfolio-v2.html` 打开首页。保留整个 `assets` 目录即可离线浏览，无需安装依赖、构建或启动服务器。

在线访问：[https://wenyu7-tech.github.io/qiuwenyu-portfolio/](https://wenyu7-tech.github.io/qiuwenyu-portfolio/)

本仓库只发布网页部分。原始 3D 工程、视频原片、维护脚本与开发记录保留在本地，不随仓库上传。

## 目录

```text
index.html                 首页入口
portfolio-v2.html          首页
approval.html              审批中心
apaas.html                 aPaaS 低码搭建平台
components.html            审批场景组件库
standards.html             消息通知与数据标题规范
website.html               AI 开发个人网站实践
assets/
  css/                     网页样式
  js/                      网页交互
  fonts/                   字体
  downloads/               作品集 PDF
  home/                    关于我的照片
  shared/                  页尾插画、企业标识、微信二维码
  projects/                五个项目共用的卡片封面
  hero-3d/                 首页优化后的 3D 资源包
  hero-ui/                 首页联系方式图标
  approval/ apaas/          对应详情页的图片
  components/ standards/
  website/                 个人网站实践详情图片
  explore/                 视觉与 AI 探索图片、音频、视频
tools/                     （本地维护，不随仓库上传）
  hero-source/             首页原始 GLB 无损备份
  media-source/            AI 视频的原始高清文件
  uiux-3d/                 3D 场景编辑器及建模源码
  blue-mascot-3d/          蓝色精灵模型与查看器
scripts/                   资源维护脚本（本地）
tests/                     浏览器回归检查（本地）
docs/                      资源来源、3D 优化记录和清理清单（本地）
```

## 维护

- 修改页面内容：编辑根目录对应的 HTML。
- 公共导航、主题、气泡：`assets/js/portfolio-common.js`。
- 首页样式：`assets/css/portfolio-v2.css`、`home-projects.css`、`explore-gallery.css`。
- 详情页公共样式与交互：`assets/css/case-study.css`、`assets/js/case-study.js`。
- Banner：小于 980px 使用 `assets/home/hero-mobile.webp` 静态插画，文字左右留白 30px。`assets/js/hero-loader.js` 在桌面布局首次出现时加载 3D 资源。
- 3D 模型：`assets/js/hero-3d.js`；原始资源在 `tools/hero-source`。优化脚本为 `scripts/optimize-hero-3d.py`，仅生成资源时需要 Pillow。
- AI 视频：网页使用 `assets/explore/alice-web.mp4`，原片保留在 `tools/media-source/alice-original.mp4`。压缩参数见 `scripts/optimize-explore-video.py`，生成视频时需要 FFmpeg；优化记录见 `docs/explore-video-optimization.json`。
- 调整场景构图：打开 `tools/uiux-3d/查看3D模型.html`；使用说明在同目录。更换路径或浏览器时，已有编辑器布局建议通过导出的 JSON 文件导入。
- Figma 来源记录在 `docs/design-sources`，其中本地资源路径均相对于项目根目录。
- 网页 PNG 素材已转换为无损 WebP，原始像素、尺寸与透明度保持不变。压缩结果及原图恢复目录见 `docs/image-optimization-20260912.json`。

`tools`、`scripts`、`tests` 和 `docs` 不参与访客页面运行。对外部署只需要根目录七个 HTML 和 `assets`；原始模型、编辑工程与开发记录留作本地维护。

## 检查

浏览器检查使用 Node.js、Playwright 和 Chrome，可通过 `PLAYWRIGHT_MODULE`、`CHROME_PATH` 设置依赖位置。运行前先执行静态资源检查：

```sh
python3 scripts/check-local-assets.py
node tests/hero-3d-smoke.cjs
node tests/explore-gallery-smoke.cjs
node tests/website-smoke.cjs
node tests/anchor-tooltip-smoke.cjs
node tests/theme-sync-smoke.cjs
node tests/case-study-smoke.cjs approval
node tests/case-study-smoke.cjs apaas
node tests/case-study-smoke.cjs components
node tests/case-study-smoke.cjs standards
```

截图与临时报告输出到系统临时目录，避免重新混入网页资源。目录整理记录见 `docs/cleanup-20260911.json`。2026-09-12 清理的旧备份和未引用过程截图已移入废纸篓，文件清单及恢复目录见 `docs/cleanup-20260912.json`。

## 设计规范

修改界面前阅读 [DESIGN.md](DESIGN.md)，按任务加载颜色、布局、卡片、导航或弹窗规范。文档基于当前实现，涉及规则变更时同步更新。
