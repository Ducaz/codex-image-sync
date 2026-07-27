# Codex Image Sync

用于扫描、筛选、预览并同步 Codex 生成图片的 Tauri 桌面工具。当前版本为 `0.2.0`。

## 功能

- 扫描 Codex 生成图片目录
- 按时间、大小和处理状态筛选，支持最近 1/3/7/30 天快捷范围
- 支持 English 与简体中文界面切换，并自动记住语言偏好
- 排序、分页、单选与多选；多选时预览最后点击的图片
- 预览图片并保持原始宽高比完整缩放，不裁切图片
- 忽略文件、会话（Session）及管理忽略规则
- 二次确认后永久删除所选原图
- 打开来源目录和目标目录
- 修改来源/目标目录、筛选条件或忽略规则后自动重新扫描
- 使用 SHA-256 内容哈希识别已同步图片，避免重复复制
- 同步时以 `Session_原文件名` 写入目标目录
- 可选强制覆盖同名文件
- 统计总数、忽略、已同步、已过滤、待同步和当前显示数量

## 技术栈

- Tauri 2 / Rust 2021
- React 19 / TypeScript
- Vite
- lucide-react
- react-day-picker

## 界面语言

首次启动时根据系统语言选择 English 或简体中文，也可以在顶部工具栏随时切换。语言偏好保存在本机浏览器/WebView 的 `localStorage` 中；界面文案集中维护在 `src/i18n.ts`，日期控件会同步切换月份、星期和操作按钮语言。

## 筛选与自动扫描

日期快捷范围按当前自然日计算。例如“最近 7 天”会把开始时间设置为 6 天前的 `00:00:00`，结束时间设置为当天的 `23:59:59`。选择快捷范围、修改日期或大小条件、切换“显示已处理”、修改忽略规则，以及选择来源/目标目录后，应用都会自动重新扫描；短时间内的连续修改会合并为一次扫描。

## 开发

安装依赖：

```powershell
npm install
```

浏览器预览使用演示数据，不读取本地图片：

```powershell
npm run dev
```

Vite 开发模式会自动热更新，修改前端代码后通常不需要手动构建即可查看效果。

运行桌面应用：

```powershell
npm run tauri:dev
```

## 构建

前端构建与类型检查：

```powershell
npm run build
```

生成桌面安装包：

```powershell
npm run tauri:build
```

桌面开发和构建需要已安装 Rust/Cargo。

## 项目结构

- `src/main.tsx`：应用状态、筛选、扫描、同步和 React 组件。
- `src/i18n.ts`：English/简体中文文案、语言检测和偏好读取。
- `src/styles.css`：全局视觉系统、日期弹层和响应式布局。
- `src-tauri/`：Rust 扫描/同步后端、Tauri 配置、权限和图标。
- `PROJECT_DESIGN.md`：界面设计原则与视觉验收标准。

## 同步规则

扫描目标目录时会计算图片内容哈希。只要内容相同，即使目标文件名或目录结构不同，也会标记为已同步。同步后的文件统一放在目标目录根部；存在 Session 时使用 `Session_原文件名`，没有 Session 时保留原文件名。

## 验证

- `npm run build`
- `cargo test --manifest-path src-tauri/Cargo.toml`

涉及界面改动时，还应在 English 和简体中文下检查 1280px 与 1080px 宽度，确认筛选栏、日期弹层、表格和预览区没有裁切或页面级横向溢出。

界面设计约束和验证标准见 [`PROJECT_DESIGN.md`](PROJECT_DESIGN.md)。
