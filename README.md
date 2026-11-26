# 简宙 · 高中理科可视化教学平台

简宙是面向高中课堂的离线教学工作台。教师可以调整模型参数、播放时间轴和导出场景图，学生可以跟着图形逐步证明定理、解析考题，并把观察结果保存为笔记。平台内置 **142 个场景**，其中自然地理 36 个、人文地理 30 个、数学 32 个、物理 44 个，配套 88 个课堂预设和 159 道随堂练习。

## 直接使用

| 使用方式 | 如何打开 |
| --- | --- |
| 浏览器离线版 | 将 HTML（约 54.3 MiB）保存到本地，用现代浏览器打开。课程、公式、图形和地图分块都已内嵌。[下载离线工作台](release/简宙-离线工作台.html) |
| Apple Silicon Mac | 打开磁盘映像（约 43.2 MiB），将「简宙」拖入「应用程序」。当前分发的是本地构建版本，尚未经过 Developer ID 签名与公证。[下载 macOS 安装包](release/简宙-macOS-arm64.dmg) |

首次打开会进入「自转与昼夜交替」。拖动地球可旋转视角，点击地表可切换观测点。时间轴支持选择时区、单步前进和回退，空格键控制播放或暂停。「课堂模式」适合投屏；在「学习记录」可恢复笔记、复习错题和打印所选笔记。收藏、笔记及答题记录保存在当前浏览器或桌面应用的本地存储中。

## 课堂内容

| 内容 | 课堂用法 |
| --- | --- |
| 日地月系统（A-35） | 拖动同一条时间轴，比较三体位置、地球上看到的月相和太阳直射纬度。第 0 日设为春分时的朔月，采用匀速圆轨道教学模型。 |
| 三维地球（A-36） | 旋转、缩放或点选地表，读取国家或地区、邻近河流与高程。国界、河流、地形可独立开关。全球贴图为 16384 × 8192，从 4 倍开始按视野载入高清分块，最高可放大至 16 倍。[查看地形原图](content/atlas/relief.jpg) |
| 数学公式与证明 | 从数学课程库进入「查阅数学公式、定理与公理」，或打开场景的「公式与证明」。59 个条目共 185 步，涵盖 36 条公式、16 条定理和 7 条公理。每步列出条件、依据或算式，14 个条目配有同步图形，空间模型可旋转。[查看分步内容](content/math-proofs.json) |
| 高考与模拟题解析 | 在场景的「考题解析」中按步骤更新题目专用图形，也可跳到关联模型。144 份题源包含 97 个高考解析条目和 100 个模拟题解析条目，覆盖全部 142 个场景。题解可离线使用，查看外部卷面需要联网。[按知识点查题](content/exams/知识点索引.md) |
| 人文地理案例 | 用答题框架整理材料中的线索，再用翻面卡片练习从要点回忆作用、从作用反推要点。30 套案例共提供 210 张复习卡。 |
| 跨版本教材 | 在课程库按教材版本筛选，或直接搜索「复数」「土壤剖面」等知识点。42 条补充讲解与例题对照 27 册教材，分布在 39 个场景；可在「教学要点」查看具体册次和章节。[查看教材数据](content/textbooks.json) |

## 本地开发与构建

在项目根目录使用 **Node.js 22.13 或更高版本**和 npm。首次安装依赖需要联网。

```sh
npm ci
npm run dev
```

开发服务固定使用本机 5173 端口。启动后可直接进入课程或地球仪。[工作台](http://127.0.0.1:5173/) · [数学推导库](http://127.0.0.1:5173/#work/C-01/proofs?scope=all) · [三维地球](http://127.0.0.1:5173/#work/A-36)

| 命令 | 用途与输出 |
| --- | --- |
| `npm run build` | 汇总第三方声明、检查 TypeScript 类型，生成 `dist/` 中的 Web 静态站点和 `release/简宙-离线工作台.html` 单文件。 |
| `npm run preview` | 在完成 Web 构建后，本地预览 `dist/`。 |
| `npm run desktop` | 启动 Tauri 桌面开发窗口。它会自行启动 Vite；若已单独运行开发服务，先停止占用 5173 端口的进程。 |
| `npm run package:desktop` | 为当前平台构建桌面应用，并自动执行 Web 构建。原生打包输出位于 `src-tauri/target/release/bundle/`，README 顶部链接的是 `release/` 中的分发副本。 |

桌面开发和打包还需要稳定版 Rust 及对应平台的 Tauri 2 系统依赖。Windows、macOS、Ubuntu 22.04 和 24.04 的构建配置可在工作流中查阅。[Tauri 开发环境要求](https://v2.tauri.app/start/prerequisites/) · [桌面构建矩阵](.github/workflows/desktop.yml)

## 维护课程与模型

| 位置 | 修改内容 |
| --- | --- |
| `content/A.json` 至 `content/D.json` | 四个学科的课程、参数、预设、练习和场景链接。字段定义见 [课程 JSON Schema](packages/schema/course.schema.json)。 |
| `content/exams/` | 题源、逐步解析及题图。编辑 `cases.json` 后执行 `node scripts/exam-index.mjs` 刷新知识点索引。 |
| `content/textbooks.json`、`content/math-proofs.json` | 教材对照、证明步骤和算式。分步几何模型在 [proofFigures.ts](packages/math-core/proofFigures.ts) 中维护。 |
| `content/atlas/` | 地图原图、概览、地表拾取数据和离线分块。常规 Web 或桌面构建直接使用已有资源。 |
| `packages/{geo,math,phys}-core/`、`packages/adapters/` | 学科计算、三维渲染、科学绘图与软件回退。 |
| `packages/engine/`、`packages/schema/` | 场景目录、时间轴、判分、本地记录及课程校验。 |
| `packages/ui/`、`packages/app/`、`src-tauri/` | React 工作台、路由与样式，以及 Tauri 原生窗口和文件保存功能。 |

三维地球采用 GMT 的 SRTM15+ v2.7 网格，地形山影使用 1 弧分数据，点选高程按 6 弧分采样。国界取自 Natural Earth v5.1.1（2022），河流取自 v5.0.0（2021）。重新生成地图时，准备国家边界与河流 ZIP、GMT 的 1 弧分 JP2 分块，以及安装了 NumPy、pyshp 和支持 JPEG 2000 的 Pillow 的 Python 环境。[地图生成脚本及参数](scripts/bake-atlas.py) · [数据来源与第三方声明](public/THIRD-PARTY-NOTICES.txt)

课程变更后可先运行 `npm run validate`，检查场景编号、参数、题源关联和证明公式。课程范围、教学流程及模型约定见整体设计文档第 16 节。[整体设计文档](简宙-理科可视化平台-整体设计文档.md)

## 验证

| 命令 | 检查内容 |
| --- | --- |
| `npm run validate` | 课程包、教材、数学推导与考题数据，并输出当前内容数量。 |
| `npm test` | 模型、时间轴、课程结构、考题与证明图层的单元测试。 |
| `npm run test:coverage` | 单元测试及学科核心代码行覆盖率，门槛为 90%。 |
| `npm run test:e2e` | 遍历场景，并检查播放、图层、截图、答题、笔记与窄屏布局。 |
| `npm run test:features` | 教材检索、逐步推导、考题模型、跨场景传参及无 WebGL 回退等交互。 |
| `npm run test:stress` | 预热后切换 20 次，检查 JavaScript 堆增长与返回同一场景时的画面差异。 |
| `npm run test:visual` | 按操作系统对比固定帧；macOS 的参考图位于 [快照目录](tests/snapshots/darwin/)。确认外观变化后可用 `npm run test:visual -- --update` 更新基线。 |

浏览器测试默认打开构建好的离线 HTML，修改代码后先执行 `npm run build`。macOS 默认使用本机 Google Chrome；其他平台可运行 `npx playwright-core install chromium` 安装测试浏览器。可用 `CHROME_PATH` 指定浏览器可执行文件。冒烟、功能和压力测试支持用 `APP_URL` 指向正在运行的 Web 服务；固定帧测试始终读取离线 HTML。

2026-11-26 在 Apple Silicon macOS 核验了课程数据和 85 项单元测试，学科核心代码行覆盖率为 98.72%。

本地依赖、构建中间文件和测试临时输出由忽略规则管理。两份锁文件、课堂分发文件、地图资源、第三方声明和视觉基线均可纳入版本管理。[忽略规则](.gitignore)
