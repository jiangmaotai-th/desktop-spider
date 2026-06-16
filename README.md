# Desktop Spider Pet

一个 Tauri 2.x + Vite + TypeScript + Rust 的跨平台桌面蜘蛛宠物 Demo。第一阶段只专注一件事：让透明置顶窗口里的程序化蜘蛛动得像活物。

## 当前效果

- 透明、无边框、置顶、全屏窗口。
- 桌面窗口默认鼠标穿透，不阻挡你点击和操作下面的应用。
- Canvas 2D 程序化绘制深灰/黑色蜘蛛。
- 当前美术版使用根目录 `蜘蛛素材123.png` 作为全俯视蜘蛛素材，运行时拆成 body/8 legs/shadow 分层绘制。
- 8 条腿使用围绕根部 pivot 的错相摆动，不引入大型动画库。
- 椭圆腹部、较小头胸部、8 条两段式腿。
- 两段 IK 计算膝关节，左右腿弯曲方向不同。
- 腿尖会短暂固定在世界坐标中，超过阈值才抬腿换落点。
- 步态错峰，每次最多 3 条腿抬起。
- 蜘蛛会自主 Random Walk：随机选点、慢-快-慢地小步移动、到达后随机停顿。
- 停顿时身体基本不动，腿部保持轻微摆动和偶发细小抖动。
- 身体有轻微晃动、转向延迟、呼吸感和受惊压低。

## 安装依赖

需要先安装：

- Node.js 20+，当前项目使用 Vite。
- Rust stable。
- Tauri 平台依赖。

安装前端和 Tauri CLI 依赖：

```bash
npm install
```

## 本地运行

运行桌面应用：

```bash
npm run tauri:dev
```

只运行浏览器预览：

```bash
npm run dev
```

浏览器预览没有真正桌面置顶窗口，但可以调试蜘蛛模拟、Canvas、状态机和键盘交互。

## 打包 Mac

在 macOS 上执行：

```bash
npm run tauri:build
```

产物会生成在 `src-tauri/target/release/bundle/` 下。若要分发给其他机器，后续还需要按 Apple 要求配置签名和 notarization。

## 打包 Windows

在 Windows 机器上安装 Rust、Node.js、Microsoft C++ Build Tools 和 Tauri Windows 依赖后执行：

```bash
npm install
npm run tauri:build
```

跨平台发布建议分别在 macOS 和 Windows 上构建，避免透明窗口、WebView2 和签名差异带来的问题。

## 调试

- `D`：开关调试层，显示状态、目标距离、速度和腿部图层 pivot 点。
- `R`：重置蜘蛛到屏幕中央。
- `Space`：暂停/继续模拟。
- 桌面版退出：点击系统托盘/菜单栏里的 Desktop Spider Pet 图标，选择“退出”。
- 当前版本优先模拟真实小蜘蛛在桌面随机游走，不拦截桌面点击。
- Tauri 桌面模式默认鼠标穿透，所以点击会交给下面的应用。

开发时建议先用：

```bash
npm run build
```

确认 TypeScript 和 Vite 能通过，再用：

```bash
npm run tauri:dev
```

检查透明置顶窗口。

## 模块结构

```text
src/
  main.ts
  Spider.ts
  Leg.ts
  SpiderBrain.ts
  SpiderConfig.ts
  MouseTracker.ts
  DebugOverlay.ts
  math/
    Vector2.ts
    easing.ts
    ik.ts
src-tauri/
  src/
    main.rs
    lib.rs
  tauri.conf.json
```

后续可以把 `Spider.render()` 和 `Leg.render()` 替换为美术拆件渲染，同时保留现在的身体运动、状态机、IK 和步态逻辑。
