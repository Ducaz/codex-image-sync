# Codex Image Sync

用于扫描、筛选、预览并同步 Codex 生成图片的 Tauri 桌面工具。当前版本为 `0.2.0`。

## 功能

- 扫描 Codex 生成图片目录
- 按时间、大小和处理状态筛选，支持最近 1/3/7/30 天快捷范围
- 支持 English 与简体中文界面切换，并自动记住语言偏好
- 排序、分页、单选与多选
- 预览图片并保持原始宽高比完整缩放
- 忽略文件、Session 及管理忽略规则
- 打开来源目录和目标目录
- 修改筛选条件、目标目录或忽略规则后自动重新扫描
- 使用 SHA-256 内容哈希识别已同步图片，避免重复复制
- 同步时以 `Session_原文件名` 写入目标目录
- 可选强制覆盖同名文件
- 统计总数、忽略、已同步、已过滤、待同步和当前显示数量

## 技术栈

- Tauri 2 / Rust 2021
- React 19 / TypeScript
- Vite
- lucide-react

## 开发

安装依赖：

```powershell
npm install
```

浏览器预览使用演示数据，不读取本地图片：

```powershell
npm run dev
```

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

## 同步规则

扫描目标目录时会计算图片内容哈希。只要内容相同，即使目标文件名或目录结构不同，也会标记为已同步。同步后的文件统一放在目标目录根部；存在 Session 时使用 `Session_原文件名`，没有 Session 时保留原文件名。

## 验证

- `npm run build`
- `cargo test --manifest-path src-tauri/Cargo.toml`

界面设计约束和验证标准见 [`PROJECT_DESIGN.md`](PROJECT_DESIGN.md)。
