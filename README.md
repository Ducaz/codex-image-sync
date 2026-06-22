# Codex Image Sync Tauri

这是 `codex-image-sync` 的 Tauri + React + TypeScript 重构版本。

## 技术栈

- Tauri 2
- React 19
- TypeScript
- Vite
- Rust 后端命令
- lucide-react 图标

## 功能覆盖

- 扫描 Codex 生成图片目录
- 默认隐藏已同步和已忽略文件
- 按时间、大小、状态筛选
- 文件列表排序、全选、反选、清空选择
- 右侧图片预览
- 忽略文件 / 忽略Session
- 忽略规则管理
- 强制覆盖
- 同步选中文件到目标目录
- 状态统计：总数、忽略、已同步、已过滤、待同步、显示

## 开发运行

安装前端依赖：

```powershell
npm install
```

浏览器预览：

```powershell
npm run dev
```

桌面运行需要先安装 Rust：

```powershell
winget install Rustlang.Rustup
```

安装后重启 PowerShell，确认：

```powershell
rustc --version
cargo --version
```

然后运行 Tauri：

```powershell
npm run tauri:dev
```

打包：

```powershell
npm run tauri:build
```

## 当前验证

当前机器尚未安装 Rust/Cargo，因此本次已验证：

- `npm run build` 前端构建通过
- 浏览器预览界面可打开

Rust 安装后再执行 `npm run tauri:dev` 和 `npm run tauri:build` 验证桌面端。
