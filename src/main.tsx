import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  Check,
  ChevronsUpDown,
  Copy,
  Eye,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Settings2,
  ShieldOff,
  Sparkles,
  X,
} from "lucide-react";
import "./styles.css";

type SortKey = "relativePath" | "session" | "sizeBytes" | "createdAt" | "status";
type SortDirection = "asc" | "desc" | "none";
type ItemStatus = "pending" | "synced" | "ignored";
type SelectionMode = "single" | "multi";

interface ImageItem {
  sourcePath: string;
  relativePath: string;
  session: string;
  sizeBytes: number;
  createdAt: string;
  status: ItemStatus;
}

interface IgnoreRules {
  sessions: string[];
  files: string[];
}

interface AppConfig {
  sourceDir: string;
  targetDir: string;
  forceOverwrite: boolean;
  showHiddenItems: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  sizeEnabled: boolean;
  sizeOperator: "greater" | "less";
  sizeValue: string;
  sizeUnit: "KiB" | "MiB";
  previewPaneWidth: number;
  ignoreRules: IgnoreRules;
}

interface ScanSummary {
  total: number;
  ignored: number;
  synced: number;
  filtered: number;
  pending: number;
  visible: number;
}

const defaultConfig: AppConfig = {
  sourceDir: "",
  targetDir: "",
  forceOverwrite: false,
  showHiddenItems: false,
  startDate: "",
  startTime: "00:00:00",
  endDate: "",
  endTime: "00:00:00",
  sizeEnabled: false,
  sizeOperator: "greater",
  sizeValue: "",
  sizeUnit: "KiB",
  previewPaneWidth: 340,
  ignoreRules: { sessions: [], files: [] },
};

const desktopRuntime = isTauri();

function winPath(value: string): string {
  return value.replaceAll("/", "\\");
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

function composeDateTime(date: string, time: string): Date | null {
  if (!date.trim()) return null;
  const parsed = new Date(`${date.trim()}T${time || "00:00:00"}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function composeDateTimeInput(date: string, time: string): string {
  if (!date.trim()) return "";
  return `${date}T${time || "00:00:00"}`;
}

function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateOnly(value: string): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function normalizeTime(value: string): string {
  if (!value) return "00:00:00";
  return value.length === 5 ? `${value}:00` : value;
}

function getThresholdBytes(config: AppConfig): number | null {
  if (!config.sizeEnabled || !config.sizeValue.trim()) return null;
  const value = Number(config.sizeValue);
  if (!Number.isFinite(value)) return null;
  return value * (config.sizeUnit === "MiB" ? 1024 * 1024 : 1024);
}

function statusText(status: ItemStatus): string {
  if (status === "ignored") return "已忽略";
  if (status === "synced") return "已同步";
  return "待同步";
}

function statusRank(status: ItemStatus): number {
  return status === "pending" ? 0 : status === "synced" ? 1 : 2;
}

function filterItems(items: ImageItem[], config: AppConfig): { visible: ImageItem[]; summary: ScanSummary } {
  const threshold = getThresholdBytes(config);
  const start = composeDateTime(config.startDate, config.startTime);
  const end = composeDateTime(config.endDate, config.endTime);
  let ignored = 0;
  let synced = 0;
  let filtered = 0;
  const visible: ImageItem[] = [];

  for (const item of items) {
    if (item.status === "ignored") ignored += 1;
    if (item.status === "synced") synced += 1;
    if (!config.showHiddenItems && item.status !== "pending") continue;

    const createdAt = new Date(item.createdAt);
    let excluded = false;
    if (start && createdAt < start) excluded = true;
    if (end && createdAt > end) excluded = true;
    if (threshold !== null) {
      excluded = config.sizeOperator === "greater" ? item.sizeBytes <= threshold : item.sizeBytes >= threshold;
    }
    if (excluded) {
      filtered += 1;
      continue;
    }
    visible.push(item);
  }

  return {
    visible,
    summary: {
      total: items.length,
      ignored,
      synced,
      filtered,
      pending: visible.filter((item) => item.status === "pending").length,
      visible: visible.length,
    },
  };
}

function sortItems(items: ImageItem[], key: SortKey, direction: SortDirection): ImageItem[] {
  if (direction === "none") return items;
  const multiplier = direction === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    let result = 0;
    if (key === "sizeBytes") result = a.sizeBytes - b.sizeBytes;
    else if (key === "createdAt") result = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    else if (key === "status") result = statusRank(a.status) - statusRank(b.status);
    else result = String(a[key]).localeCompare(String(b[key]));
    return result * multiplier;
  });
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!desktopRuntime) throw new Error("Tauri runtime is not available in browser preview.");
  return invoke<T>(command, args);
}

function App() {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [allItems, setAllItems] = useState<ImageItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState<SelectionMode>("single");
  const [lastSelectedPath, setLastSelectedPath] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("relativePath");
  const [sortDirection, setSortDirection] = useState<SortDirection>("none");
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [openDatePicker, setOpenDatePicker] = useState<"start" | "end" | null>(null);
  const [message, setMessage] = useState("准备扫描");
  const [rulesOpen, setRulesOpen] = useState(false);
  const scanTimer = useRef<number | null>(null);

  const { visible, summary } = useMemo(() => filterItems(allItems, config), [allItems, config]);
  const sortedVisible = useMemo(() => sortItems(visible, sortKey, sortDirection), [visible, sortKey, sortDirection]);
  const pageCount = Math.max(1, Math.ceil(sortedVisible.length / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pagedItems = sortedVisible.slice(safePageIndex * pageSize, safePageIndex * pageSize + pageSize);
  const selectedItems = sortedVisible.filter((item) => selected.has(item.relativePath));
  const selectedPendingCount = selectedItems.filter((item) => item.status === "pending").length;
  const previewItem = sortedVisible.find((item) => item.relativePath === lastSelectedPath) ?? selectedItems[0] ?? pagedItems[0];

  useEffect(() => {
    void boot();
    return () => {
      if (scanTimer.current !== null) window.clearTimeout(scanTimer.current);
    };
  }, []);

  useEffect(() => {
    setPageIndex(0);
  }, [config, allItems, sortKey, sortDirection, pageSize]);

  async function boot() {
    if (!desktopRuntime) {
      setConfig({ ...defaultConfig, sourceDir: "C:\\Users\\demo\\.codex\\generated_images", targetDir: "D:\\Pictures\\Codex" });
      setAllItems(makeDemoItems());
      setMessage("浏览器预览模式：安装 Rust 后可运行 Tauri 桌面版。");
      return;
    }
    const loaded = await call<AppConfig>("load_config");
    setConfig(loaded);
    await scan(loaded);
  }

  async function persist(next: AppConfig) {
    setConfig(next);
    if (desktopRuntime) await call("save_config", { config: next });
  }

  async function chooseDirectory(kind: "source" | "target") {
    try {
      setMessage("正在打开目录选择...");
      const selectedDir = await open({ directory: true, multiple: false });
      if (typeof selectedDir !== "string") {
        setMessage("已取消选择。");
        return;
      }
      const next = { ...config, [kind === "source" ? "sourceDir" : "targetDir"]: winPath(selectedDir) };
      await persist(next);
      setMessage(kind === "source" ? "来源目录已更新。" : "目标目录已更新。");
      await scan(next);
    } catch (error) {
      setMessage(`目录选择失败：${String(error)}`);
    }
  }

  async function openDirectory(path: string, label: string) {
    const selectedPath = path.trim();
    if (!selectedPath) return;
    if (!desktopRuntime) {
      setMessage("浏览器预览模式无法打开本地路径。");
      return;
    }
    try {
      await openPath(selectedPath);
      setMessage(`${label}目录已打开。`);
    } catch (error) {
      setMessage(`${label}目录打开失败：${String(error)}`);
    }
  }

  async function scan(nextConfig = config) {
    if (scanTimer.current !== null) {
      window.clearTimeout(scanTimer.current);
      scanTimer.current = null;
    }
    if (!desktopRuntime) {
      setAllItems(makeDemoItems());
      return;
    }
    setMessage("扫描中...");
    const items = await call<ImageItem[]>("scan_images", {
      sourceDir: nextConfig.sourceDir,
      targetDir: nextConfig.targetDir,
      ignoreRules: nextConfig.ignoreRules,
    });
    setAllItems(items);
    setSelected(new Set());
    setLastSelectedPath(null);
    setMessage(`扫描完成：${items.length} 个文件`);
  }

  async function syncSelected() {
    const items = sortedVisible.filter((item) => selected.has(item.relativePath) && item.status === "pending");
    if (!items.length) {
      setMessage("请选择待同步文件。");
      return;
    }
    if (!config.targetDir) {
      setMessage("请先选择目标目录。");
      return;
    }
    const result = await call<{ copied: number; skippedExisting: number; skippedIgnored: number; errors: string[] }>(
      "sync_images",
      { targetDir: config.targetDir, items, ignoreRules: config.ignoreRules, forceOverwrite: config.forceOverwrite },
    );
    setMessage(`复制 ${result.copied}，已存在 ${result.skippedExisting}，忽略 ${result.skippedIgnored}，失败 ${result.errors.length}`);
    await scan(config);
  }

  async function updateConfig(patch: Partial<AppConfig>) {
    const next = { ...config, ...patch };
    await persist(next);
    if (Object.keys(patch).some((key) => key !== "forceOverwrite" && key !== "previewPaneWidth")) {
      scheduleScan(next);
    }
  }

  function scheduleScan(nextConfig: AppConfig) {
    if (scanTimer.current !== null) window.clearTimeout(scanTimer.current);
    scanTimer.current = window.setTimeout(() => {
      scanTimer.current = null;
      void scan(nextConfig);
    }, 350);
  }

  function applyRecentDays(days: number) {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - days + 1);
    void updateConfig({
      startDate: formatDateOnly(start),
      startTime: "00:00:00",
      endDate: formatDateOnly(end),
      endTime: "23:59:59",
    });
  }

  function toggleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection("asc");
      return;
    }
    setSortDirection(sortDirection === "asc" ? "desc" : sortDirection === "desc" ? "none" : "asc");
  }

  async function addIgnore(type: "file" | "session") {
    const files = new Set(config.ignoreRules.files);
    const sessions = new Set(config.ignoreRules.sessions);
    selectedItems.forEach((item) => {
      if (type === "file") files.add(item.relativePath);
      else if (item.session) sessions.add(item.session);
    });
    await updateConfig({ ignoreRules: { files: [...files], sessions: [...sessions] } });
    setSelected(new Set());
    setLastSelectedPath(null);
  }

  function selectPage() {
    setSelectionMode("multi");
    setSelected(new Set(pagedItems.map((item) => item.relativePath)));
    setLastSelectedPath(pagedItems.at(-1)?.relativePath ?? null);
  }

  function invertPageSelection() {
    setSelectionMode("multi");
    setSelected(new Set(pagedItems.filter((item) => !selected.has(item.relativePath)).map((item) => item.relativePath)));
    setLastSelectedPath(pagedItems.at(-1)?.relativePath ?? null);
  }

  function clearSelection() {
    setSelected(new Set());
    setLastSelectedPath(null);
  }

  function changeSelectionMode(mode: SelectionMode) {
    setSelectionMode(mode);
    if (mode === "single") {
      const firstSelected = selectedItems[0]?.relativePath ?? null;
      setSelected(firstSelected ? new Set([firstSelected]) : new Set());
      setLastSelectedPath(firstSelected);
    }
  }

  function toggleSelection(item: ImageItem, event: React.MouseEvent<HTMLTableRowElement>) {
    const relativePath = item.relativePath;
    if (event.shiftKey) {
      setSelectionMode("multi");
      setSelected((current) => {
        const currentIndex = sortedVisible.findIndex((entry) => entry.relativePath === relativePath);
        const anchorIndex = lastSelectedPath
          ? sortedVisible.findIndex((entry) => entry.relativePath === lastSelectedPath)
          : -1;
        if (currentIndex < 0 || anchorIndex < 0) return new Set([relativePath]);
        const [start, end] = currentIndex < anchorIndex ? [currentIndex, anchorIndex] : [anchorIndex, currentIndex];
        const next = new Set(current);
        sortedVisible.slice(start, end + 1).forEach((entry) => next.add(entry.relativePath));
        return next;
      });
      setLastSelectedPath(relativePath);
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      setSelectionMode("multi");
      setSelected((current) => {
        const next = new Set(current);
        if (next.has(relativePath)) next.delete(relativePath);
        else next.add(relativePath);
        return next;
      });
      setLastSelectedPath(relativePath);
      return;
    }

    if (selectionMode === "single") {
      setSelected(new Set([relativePath]));
      setLastSelectedPath(relativePath);
      return;
    }

    setSelected((current) => {
      const next = new Set(current);
      if (next.has(relativePath)) next.delete(relativePath);
      else next.add(relativePath);
      return next;
    });
    setLastSelectedPath(relativePath);
  }

  return (
    <main className="app-shell">
      <header className="command-header">
        <div className="product-mark" aria-hidden="true"><Sparkles size={17} /></div>
        <div className="product-copy">
          <div className="brand-row"><span>Codex Image Sync</span><span className="runtime-badge">{desktopRuntime ? "Desktop" : "Preview"}</span></div>
          <h1>图像同步工作台</h1>
        </div>
        <div className="header-status">
          <span>待同步</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="hero-actions">
          <button onClick={() => scan()}><RefreshCw size={16} />重新扫描</button>
          <button className="primary" onClick={syncSelected} disabled={!selectedPendingCount}>
            <Copy size={16} />同步所选{selectedPendingCount > 0 && <span className="action-count">{selectedPendingCount}</span>}
          </button>
        </div>
      </header>

      <section className="path-grid" aria-label="同步目录">
        <PathField label="来源" value={config.sourceDir} onChoose={() => chooseDirectory("source")} onOpen={() => openDirectory(config.sourceDir, "来源")} />
        <PathField label="目标" value={config.targetDir} onChoose={() => chooseDirectory("target")} onOpen={() => openDirectory(config.targetDir, "目标")} />
      </section>

      <section className="control-panel">
        <div className="control-heading">
          <div><Settings2 size={15} /><span>筛选与同步策略</span></div>
          <button className="quiet-button" onClick={() => updateConfig({ startDate: "", endDate: "", sizeEnabled: false, sizeValue: "" })}><X size={14} />重置筛选</button>
        </div>
        <div className="control-content">
          <div className="filter-group time-grid">
            <span className="group-label">创建时间</span>
            <DateTimeField
              label="开始"
              placeholder="不限"
              date={config.startDate}
              time={config.startTime}
              open={openDatePicker === "start"}
              onToggle={() => setOpenDatePicker(openDatePicker === "start" ? null : "start")}
              onClose={() => setOpenDatePicker(null)}
              onChange={(value) => updateConfig({ startDate: value.date, startTime: value.time })}
              onPreset={applyRecentDays}
            />
            <DateTimeField
              label="结束"
              placeholder="不限"
              date={config.endDate}
              time={config.endTime}
              open={openDatePicker === "end"}
              onToggle={() => setOpenDatePicker(openDatePicker === "end" ? null : "end")}
              onClose={() => setOpenDatePicker(null)}
              onChange={(value) => updateConfig({ endDate: value.date, endTime: value.time })}
              onPreset={applyRecentDays}
            />
          </div>
          <div className="filter-group size-filter">
            <span className="group-label">文件体积</span>
            <label className="toggle"><input type="checkbox" checked={config.sizeEnabled} onChange={(event) => updateConfig({ sizeEnabled: event.target.checked })} /><span>启用</span></label>
            <select aria-label="文件大小条件" value={config.sizeOperator} onChange={(event) => updateConfig({ sizeOperator: event.target.value as AppConfig["sizeOperator"] })}><option value="greater">大于</option><option value="less">小于</option></select>
            <input aria-label="文件大小数值" inputMode="decimal" value={config.sizeValue} onChange={(event) => updateConfig({ sizeValue: event.target.value })} placeholder="数值" />
            <select aria-label="文件大小单位" value={config.sizeUnit} onChange={(event) => updateConfig({ sizeUnit: event.target.value as AppConfig["sizeUnit"] })}><option value="KiB">KiB</option><option value="MiB">MiB</option></select>
          </div>
          <div className="filter-group switches">
            <span className="group-label">策略</span>
            <label className="toggle"><input type="checkbox" checked={config.forceOverwrite} onChange={(event) => updateConfig({ forceOverwrite: event.target.checked })} /><span>强制覆盖</span></label>
            <label className="toggle"><input type="checkbox" checked={config.showHiddenItems} onChange={(event) => updateConfig({ showHiddenItems: event.target.checked })} /><span>显示已处理</span></label>
            <button className="ghost" onClick={() => setRulesOpen(true)}><ShieldOff size={15} />忽略规则</button>
          </div>
        </div>
      </section>

      <section className="workspace">
        <div className="table-panel">
          <div className="table-toolbar">
            <div className="panel-title"><Search size={16} /><span>图片列表</span><span className="result-count">{sortedVisible.length}</span></div>
            <div className="toolbar-actions">
              <div className="segmented">
                <button aria-pressed={selectionMode === "single"} className={selectionMode === "single" ? "active" : ""} onClick={() => changeSelectionMode("single")}>单选</button>
                <button aria-pressed={selectionMode === "multi"} className={selectionMode === "multi" ? "active" : ""} onClick={() => changeSelectionMode("multi")}>多选</button>
              </div>
              <button onClick={selectPage}>全选</button>
              <button onClick={invertPageSelection}>反选</button>
              <button onClick={clearSelection} disabled={!selected.size}>清空</button>
              <span className="toolbar-divider" aria-hidden="true" />
              <button onClick={() => addIgnore("file")} disabled={!selected.size}><ShieldOff size={14} />忽略文件</button>
              <button onClick={() => addIgnore("session")} disabled={!selected.size}>忽略 Session</button>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th className="check-col"></th><Sortable label="文件" column="relativePath" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label="Session" column="session" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label="大小" column="sizeBytes" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label="时间" column="createdAt" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label="状态" column="status" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /></tr></thead>
              <tbody>
                {pagedItems.length ? pagedItems.map((item) => (
                  <tr key={item.relativePath} className={selected.has(item.relativePath) ? "selected" : ""} onClick={(event) => toggleSelection(item, event)}>
                    <td><span className="check">{selected.has(item.relativePath) && <Check size={14} />}</span></td>
                    <td className="path-cell" title={item.relativePath}>{item.relativePath}</td>
                    <td title={item.session}>{item.session}</td>
                    <td>{formatSize(item.sizeBytes)}</td>
                    <td>{item.createdAt.replace("T", " ").slice(0, 19)}</td>
                    <td><span className={`status ${item.status}`}>{statusText(item.status)}</span></td>
                  </tr>
                )) : <tr className="empty-row"><td colSpan={6}><ImageIcon size={20} /><span>没有符合当前条件的图片</span></td></tr>}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>{sortedVisible.length ? safePageIndex * pageSize + 1 : 0}-{Math.min((safePageIndex + 1) * pageSize, sortedVisible.length)} / {sortedVisible.length}</span>
            <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
            <button onClick={() => setPageIndex((current) => Math.max(0, current - 1))} disabled={safePageIndex === 0}>上一页</button>
            <button onClick={() => setPageIndex((current) => Math.min(pageCount - 1, current + 1))} disabled={safePageIndex >= pageCount - 1}>下一页</button>
          </div>
        </div>
        <PreviewPanel item={previewItem} />
      </section>

      <footer className="status-footer">
        <span className="status-message"><span className="status-pulse" aria-hidden="true" />{message}</span>
        <div className="mini-stats">
          <Stat label="总" value={summary.total} />
          <Stat label="忽略" value={summary.ignored} />
          <Stat label="同步" value={summary.synced} />
          <Stat label="过滤" value={summary.filtered} />
          <Stat label="待同步" value={summary.pending} accent />
          <Stat label="显示" value={summary.visible} />
        </div>
      </footer>
      {rulesOpen && <RulesModal config={config} onClose={() => setRulesOpen(false)} onSave={updateConfig} />}
    </main>
  );
}

function PathField({ label, value, onChoose, onOpen }: { label: string; value: string; onChoose: () => void; onOpen: () => void }) {
  return (
    <div className="path-field">
      <span className="path-label">{label}</span>
      <code title={value}>{winPath(value || "未选择")}</code>
      <button onClick={onChoose}><FolderOpen size={16} />选择</button>
      <button className="icon-button" aria-label={`打开${label}目录`} title={`打开${label}目录`} onClick={onOpen} disabled={!value.trim()}><ExternalLink size={15} /></button>
    </div>
  );
}

function DateTimeField({
  label,
  placeholder,
  date,
  time,
  open,
  onToggle,
  onClose,
  onChange,
  onPreset,
}: {
  label: string;
  placeholder: string;
  date: string;
  time: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChange: (value: { date: string; time: string }) => void;
  onPreset: (days: number) => void;
}) {
  const value = composeDateTimeInput(date, time);
  const display = value ? value.replace("T", " ") : "";
  const selectedDate = parseDateOnly(date);

  return (
    <div className="datetime-field">
      <span>{label}</span>
      <input
        className="datetime-display"
        type="text"
        readOnly
        value={display}
        placeholder={placeholder}
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") onToggle();
        }}
      />
      {open && (
        <div className="datetime-popover">
          <div className="datetime-calendar">
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={(selectedDay) => {
                if (selectedDay) onChange({ date: formatDateOnly(selectedDay), time: normalizeTime(time) });
              }}
            />
            <div className="quick-ranges" aria-label="快捷日期范围">
              <span>快捷范围</span>
              {[1, 3, 7, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    onPreset(days);
                    onClose();
                  }}
                >
                  最近 {days} 天
                </button>
              ))}
            </div>
          </div>
          <label className="time-input">
            <span>Time</span>
            <input type="time" step={1} value={normalizeTime(time)} onChange={(event) => onChange({ date, time: normalizeTime(event.target.value) })} />
          </label>
          <div className="datetime-actions">
            <button className="ghost" onClick={() => onChange({ date: "", time: "00:00:00" })}>Clear</button>
            <button onClick={onClose}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return <div className={`stat ${accent ? "accent" : ""}`}><span>{label}</span><strong>{value}</strong></div>;
}

function Sortable({ label, column, sortKey, direction, onSort }: { label: string; column: SortKey; sortKey: SortKey; direction: SortDirection; onSort: (key: SortKey) => void }) {
  return <th><button className="sort-button" onClick={() => onSort(column)}><span>{label}</span><ChevronsUpDown size={13} className={sortKey === column && direction !== "none" ? "active-sort" : ""} /></button></th>;
}

function PreviewPanel({ item }: { item?: ImageItem }) {
  const imageUrl = item ? (desktopRuntime ? convertFileSrc(item.sourcePath) : "") : "";
  return <aside className="preview-panel"><div className="preview-head"><div><Eye size={16} /><span>预览</span></div>{item && <span className={`status ${item.status}`}>{statusText(item.status)}</span>}</div><div className="preview-box">{item ? (imageUrl ? <img src={imageUrl} alt={item.relativePath} /> : <div className="preview-placeholder"><ImageIcon /><span>浏览器预览模式</span><small>桌面端将显示本地图片</small></div>) : <div className="preview-placeholder"><ImageIcon /><span>选择图片后预览</span></div>}</div>{item && <div className="preview-meta"><p title={item.relativePath}>{item.relativePath}</p><span>{item.session}</span><strong>{formatSize(item.sizeBytes)}</strong></div>}</aside>;
}

function RulesModal({ config, onClose, onSave }: { config: AppConfig; onClose: () => void; onSave: (patch: Partial<AppConfig>) => Promise<void> }) {
  const [files, setFiles] = useState(config.ignoreRules.files.join("\n"));
  const [sessions, setSessions] = useState(config.ignoreRules.sessions.join("\n"));
  async function save() {
    await onSave({ ignoreRules: { files: files.split("\n").map((item) => item.trim()).filter(Boolean), sessions: sessions.split("\n").map((item) => item.trim()).filter(Boolean) } });
    onClose();
  }
  return <div className="modal-backdrop"><div className="modal"><h2>忽略规则</h2><label>文件<textarea value={files} onChange={(event) => setFiles(event.target.value)} /></label><label>Session<textarea value={sessions} onChange={(event) => setSessions(event.target.value)} /></label><div className="modal-actions"><button onClick={onClose}>取消</button><button className="primary" onClick={save}>保存</button></div></div></div>;
}

function makeDemoItems(): ImageItem[] {
  return Array.from({ length: 18 }, (_, index) => ({ sourcePath: "", relativePath: `demo-session-${Math.floor(index / 6) + 1}\\sample-image-${String(index + 1).padStart(2, "0")}.png`, session: `demo-session-${Math.floor(index / 6) + 1}`, sizeBytes: 140_000 + index * 43_000, createdAt: new Date(Date.now() - index * 3600_000).toISOString(), status: index % 7 === 0 ? "ignored" : index % 5 === 0 ? "synced" : "pending" }));
}

createRoot(document.getElementById("app")!).render(<React.StrictMode><App /></React.StrictMode>);
