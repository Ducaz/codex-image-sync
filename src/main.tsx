import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { DayPicker } from "react-day-picker";
import { enUS, zhCN } from "react-day-picker/locale";
import "react-day-picker/style.css";
import {
  Check,
  ChevronsUpDown,
  Copy,
  Eye,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Languages,
  RefreshCw,
  Search,
  Settings2,
  ShieldOff,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { getInitialLanguage, languageStorageKey, translations, type Language, type Messages } from "./i18n";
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

function statusText(status: ItemStatus, text: Messages): string {
  if (status === "ignored") return text.statusIgnored;
  if (status === "synced") return text.statusSynced;
  return text.statusPending;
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
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const text = translations[language];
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
  const [message, setMessage] = useState(text.readyScan);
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
    document.documentElement.lang = language;
    localStorage.setItem(languageStorageKey, language);
  }, [language]);

  useEffect(() => {
    setPageIndex(0);
  }, [config, allItems, sortKey, sortDirection, pageSize]);

  async function boot() {
    if (!desktopRuntime) {
      setConfig({ ...defaultConfig, sourceDir: "C:\\Users\\demo\\.codex\\generated_images", targetDir: "D:\\Pictures\\Codex" });
      setAllItems(makeDemoItems());
      setMessage(text.browserModeNotice);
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
      setMessage(text.openingDirectory);
      const selectedDir = await open({ directory: true, multiple: false });
      if (typeof selectedDir !== "string") {
        setMessage(text.selectionCancelled);
        return;
      }
      const next = { ...config, [kind === "source" ? "sourceDir" : "targetDir"]: winPath(selectedDir) };
      await persist(next);
      setMessage(text.directoryUpdated(kind === "source" ? text.source : text.target));
      await scan(next);
    } catch (error) {
      setMessage(text.directorySelectionFailed(String(error)));
    }
  }

  async function openDirectory(path: string, label: string) {
    const selectedPath = path.trim();
    if (!selectedPath) return;
    if (!desktopRuntime) {
      setMessage(text.browserCannotOpen);
      return;
    }
    try {
      await openPath(selectedPath);
      setMessage(text.directoryOpened(label));
    } catch (error) {
      setMessage(text.directoryOpenFailed(label, String(error)));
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
    setMessage(text.scanning);
    const items = await call<ImageItem[]>("scan_images", {
      sourceDir: nextConfig.sourceDir,
      targetDir: nextConfig.targetDir,
      ignoreRules: nextConfig.ignoreRules,
    });
    setAllItems(items);
    setSelected(new Set());
    setLastSelectedPath(null);
    setMessage(text.scanComplete(items.length));
  }

  async function syncSelected() {
    const items = sortedVisible.filter((item) => selected.has(item.relativePath) && item.status === "pending");
    if (!items.length) {
      setMessage(text.choosePending);
      return;
    }
    if (!config.targetDir) {
      setMessage(text.chooseTarget);
      return;
    }
    const result = await call<{ copied: number; skippedExisting: number; skippedIgnored: number; errors: string[] }>(
      "sync_images",
      { targetDir: config.targetDir, items, ignoreRules: config.ignoreRules, forceOverwrite: config.forceOverwrite },
    );
    setMessage(text.syncComplete(result.copied, result.skippedExisting, result.skippedIgnored, result.errors.length));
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

  function changeLanguage(nextLanguage: Language) {
    setLanguage(nextLanguage);
    setMessage(translations[nextLanguage].readyScan);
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

  async function deleteSelectedOriginals() {
    if (!selectedItems.length) return;
    if (!desktopRuntime) {
      setMessage(text.browserCannotDelete);
      return;
    }
    if (!window.confirm(text.deleteOriginalConfirm(selectedItems.length))) return;
    try {
      const result = await call<{ deleted: number; errors: string[] }>("delete_source_images", {
        sourceDir: config.sourceDir,
        relativePaths: selectedItems.map((item) => item.relativePath),
      });
      await scan(config);
      setMessage(text.deleteOriginalComplete(result.deleted, result.errors.length));
    } catch (error) {
      setMessage(text.deleteOriginalFailed(String(error)));
    }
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
          <div className="brand-row"><span>Codex Image Sync</span><span className="runtime-badge">{desktopRuntime ? text.desktop : text.preview}</span></div>
          <h1>{text.appTitle}</h1>
        </div>
        <div className="header-status">
          <span>{text.pending}</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="hero-actions">
          <label className="language-switcher">
            <Languages size={15} aria-hidden="true" />
            <select aria-label={text.language} value={language} onChange={(event) => changeLanguage(event.target.value as Language)}>
              <option value="zh-CN">{text.simplifiedChinese}</option>
              <option value="en">{text.english}</option>
            </select>
          </label>
          <button onClick={() => scan()}><RefreshCw size={16} />{text.rescan}</button>
          <button className="primary" onClick={syncSelected} disabled={!selectedPendingCount}>
            <Copy size={16} />{text.syncSelected}{selectedPendingCount > 0 && <span className="action-count">{selectedPendingCount}</span>}
          </button>
        </div>
      </header>

      <section className="path-grid" aria-label={text.syncDirectories}>
        <PathField label={text.source} value={config.sourceDir} onChoose={() => chooseDirectory("source")} onOpen={() => openDirectory(config.sourceDir, text.source)} text={text} />
        <PathField label={text.target} value={config.targetDir} onChoose={() => chooseDirectory("target")} onOpen={() => openDirectory(config.targetDir, text.target)} text={text} />
      </section>

      <section className="control-panel">
        <div className="control-heading">
          <div><Settings2 size={15} /><span>{text.filterStrategy}</span></div>
          <button className="quiet-button" onClick={() => updateConfig({ startDate: "", endDate: "", sizeEnabled: false, sizeValue: "" })}><X size={14} />{text.resetFilters}</button>
        </div>
        <div className="control-content">
          <div className="filter-group time-grid">
            <span className="group-label">{text.createdTime}</span>
            <DateTimeField
              label={text.start}
              placeholder={text.unlimited}
              date={config.startDate}
              time={config.startTime}
              open={openDatePicker === "start"}
              onToggle={() => setOpenDatePicker(openDatePicker === "start" ? null : "start")}
              onClose={() => setOpenDatePicker(null)}
              onChange={(value) => updateConfig({ startDate: value.date, startTime: value.time })}
              onPreset={applyRecentDays}
              language={language}
              text={text}
            />
            <DateTimeField
              label={text.end}
              placeholder={text.unlimited}
              date={config.endDate}
              time={config.endTime}
              open={openDatePicker === "end"}
              onToggle={() => setOpenDatePicker(openDatePicker === "end" ? null : "end")}
              onClose={() => setOpenDatePicker(null)}
              onChange={(value) => updateConfig({ endDate: value.date, endTime: value.time })}
              onPreset={applyRecentDays}
              language={language}
              text={text}
            />
          </div>
          <div className="filter-group size-filter">
            <label className="size-filter-toggle">
              <input className="size-filter-switch" aria-label={`${text.fileSize}: ${text.enabled}`} type="checkbox" checked={config.sizeEnabled} onChange={(event) => updateConfig({ sizeEnabled: event.target.checked })} />
              <span className="group-label">{text.fileSize}</span>
            </label>
            <div className={`size-filter-control ${config.sizeEnabled ? "active" : ""}`}>
              <select aria-label={text.sizeCondition} value={config.sizeOperator} onChange={(event) => updateConfig({ sizeOperator: event.target.value as AppConfig["sizeOperator"] })}><option value="greater">{text.greater}</option><option value="less">{text.less}</option></select>
              <input aria-label={text.sizeValue} inputMode="decimal" value={config.sizeValue} onChange={(event) => updateConfig({ sizeValue: event.target.value })} placeholder={text.numericValue} />
              <select aria-label={text.sizeUnit} value={config.sizeUnit} onChange={(event) => updateConfig({ sizeUnit: event.target.value as AppConfig["sizeUnit"] })}><option value="KiB">KiB</option><option value="MiB">MiB</option></select>
            </div>
          </div>
          <div className="filter-group switches">
            <span className="group-label">{text.strategy}</span>
            <label className="toggle"><input type="checkbox" checked={config.forceOverwrite} onChange={(event) => updateConfig({ forceOverwrite: event.target.checked })} /><span>{text.forceOverwrite}</span></label>
            <label className="toggle"><input type="checkbox" checked={config.showHiddenItems} onChange={(event) => updateConfig({ showHiddenItems: event.target.checked })} /><span>{text.showProcessed}</span></label>
            <button className="ghost" onClick={() => setRulesOpen(true)}><ShieldOff size={15} />{text.ignoreRules}</button>
          </div>
        </div>
      </section>

      <section className="workspace">
        <div className="table-panel">
          <div className="table-toolbar">
            <div className="panel-title"><Search size={16} /><span>{text.imageList}</span><span className="result-count">{sortedVisible.length}</span></div>
            <div className="toolbar-actions">
              <div className="segmented">
                <button aria-pressed={selectionMode === "single"} className={selectionMode === "single" ? "active" : ""} onClick={() => changeSelectionMode("single")}>{text.single}</button>
                <button aria-pressed={selectionMode === "multi"} className={selectionMode === "multi" ? "active" : ""} onClick={() => changeSelectionMode("multi")}>{text.multi}</button>
              </div>
              <button onClick={selectPage}>{text.selectAll}</button>
              <button onClick={invertPageSelection}>{text.invertSelection}</button>
              <button onClick={clearSelection} disabled={!selected.size}>{text.clearSelection}</button>
              <span className="toolbar-divider" aria-hidden="true" />
              <button onClick={() => addIgnore("file")} disabled={!selected.size}><ShieldOff size={14} />{text.ignoreFile}</button>
              <button onClick={() => addIgnore("session")} disabled={!selected.size}>{text.ignoreSession}</button>
              <span className="toolbar-divider" aria-hidden="true" />
              <button className="danger-action" onClick={deleteSelectedOriginals} disabled={!selected.size}><Trash2 size={14} />{text.deleteOriginal}</button>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th className="check-col"></th><Sortable label={text.file} column="relativePath" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.session} column="session" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.size} column="sizeBytes" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.time} column="createdAt" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.status} column="status" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /></tr></thead>
              <tbody>
                {pagedItems.length ? pagedItems.map((item) => (
                  <tr key={item.relativePath} className={selected.has(item.relativePath) ? "selected" : ""} onClick={(event) => toggleSelection(item, event)}>
                    <td><span className="check">{selected.has(item.relativePath) && <Check size={14} />}</span></td>
                    <td className="path-cell" title={item.relativePath}>{item.relativePath}</td>
                    <td title={item.session}>{item.session}</td>
                    <td>{formatSize(item.sizeBytes)}</td>
                    <td>{item.createdAt.replace("T", " ").slice(0, 19)}</td>
                    <td><span className={`status ${item.status}`}>{statusText(item.status, text)}</span></td>
                  </tr>
                )) : <tr className="empty-row"><td colSpan={6}><ImageIcon size={20} /><span>{text.emptyResults}</span></td></tr>}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>{sortedVisible.length ? safePageIndex * pageSize + 1 : 0}-{Math.min((safePageIndex + 1) * pageSize, sortedVisible.length)} / {sortedVisible.length}</span>
            <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
              <option value={20}>20 / {text.page}</option>
              <option value={50}>50 / {text.page}</option>
              <option value={100}>100 / {text.page}</option>
            </select>
            <button onClick={() => setPageIndex((current) => Math.max(0, current - 1))} disabled={safePageIndex === 0}>{text.previous}</button>
            <button onClick={() => setPageIndex((current) => Math.min(pageCount - 1, current + 1))} disabled={safePageIndex >= pageCount - 1}>{text.next}</button>
          </div>
        </div>
        <PreviewPanel item={previewItem} text={text} />
      </section>

      <footer className="status-footer">
        <span className="status-message"><span className="status-pulse" aria-hidden="true" />{message}</span>
        <div className="mini-stats">
          <Stat label={text.total} value={summary.total} />
          <Stat label={text.ignored} value={summary.ignored} />
          <Stat label={text.synced} value={summary.synced} />
          <Stat label={text.filtered} value={summary.filtered} />
          <Stat label={text.pending} value={summary.pending} accent />
          <Stat label={text.shown} value={summary.visible} />
        </div>
      </footer>
      {rulesOpen && <RulesModal config={config} onClose={() => setRulesOpen(false)} onSave={updateConfig} text={text} />}
    </main>
  );
}

function PathField({ label, value, onChoose, onOpen, text }: { label: string; value: string; onChoose: () => void; onOpen: () => void; text: Messages }) {
  return (
    <div className="path-field">
      <span className="path-label">{label}</span>
      <code title={value}>{winPath(value || text.notSelected)}</code>
      <button onClick={onChoose}><FolderOpen size={16} />{text.choose}</button>
      <button className="icon-button" aria-label={text.openFolder(label)} title={text.openFolder(label)} onClick={onOpen} disabled={!value.trim()}><ExternalLink size={15} /></button>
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
  language,
  text,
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
  language: Language;
  text: Messages;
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
              locale={language === "zh-CN" ? zhCN : enUS}
              selected={selectedDate}
              onSelect={(selectedDay) => {
                if (selectedDay) onChange({ date: formatDateOnly(selectedDay), time: normalizeTime(time) });
              }}
            />
          </div>
          <label className="time-input">
            <span>{text.time}</span>
            <input type="time" step={1} value={normalizeTime(time)} onChange={(event) => onChange({ date, time: normalizeTime(event.target.value) })} />
          </label>
          <div className="datetime-actions">
            <div className="quick-ranges" aria-label={text.quickRange}>
              {[1, 3, 7, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    onPreset(days);
                    onClose();
                  }}
                >
                  {text.recentDays(days)}
                </button>
              ))}
            </div>
            <div className="datetime-confirm">
              <button className="ghost" onClick={() => onChange({ date: "", time: "00:00:00" })}>{text.clear}</button>
              <button onClick={onClose}>{text.done}</button>
            </div>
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

function PreviewPanel({ item, text }: { item?: ImageItem; text: Messages }) {
  const imageUrl = item ? (desktopRuntime ? convertFileSrc(item.sourcePath) : "") : "";
  return <aside className="preview-panel"><div className="preview-head"><div><Eye size={16} /><span>{text.previewPanel}</span></div>{item && <span className={`status ${item.status}`}>{statusText(item.status, text)}</span>}</div><div className="preview-box">{item ? (imageUrl ? <img src={imageUrl} alt={item.relativePath} /> : <div className="preview-placeholder"><ImageIcon /><span>{text.browserPreview}</span><small>{text.desktopPreviewHint}</small></div>) : <div className="preview-placeholder"><ImageIcon /><span>{text.selectImage}</span></div>}</div>{item && <div className="preview-meta"><p title={item.relativePath}>{item.relativePath}</p><span>{item.session}</span><strong>{formatSize(item.sizeBytes)}</strong></div>}</aside>;
}

function RulesModal({ config, onClose, onSave, text }: { config: AppConfig; onClose: () => void; onSave: (patch: Partial<AppConfig>) => Promise<void>; text: Messages }) {
  const [files, setFiles] = useState(config.ignoreRules.files.join("\n"));
  const [sessions, setSessions] = useState(config.ignoreRules.sessions.join("\n"));
  async function save() {
    await onSave({ ignoreRules: { files: files.split("\n").map((item) => item.trim()).filter(Boolean), sessions: sessions.split("\n").map((item) => item.trim()).filter(Boolean) } });
    onClose();
  }
  return <div className="modal-backdrop"><div className="modal"><h2>{text.ignoreRules}</h2><label>{text.file}<textarea value={files} onChange={(event) => setFiles(event.target.value)} /></label><label>{text.session}<textarea value={sessions} onChange={(event) => setSessions(event.target.value)} /></label><div className="modal-actions"><button onClick={onClose}>{text.cancel}</button><button className="primary" onClick={save}>{text.save}</button></div></div></div>;
}

function makeDemoItems(): ImageItem[] {
  return Array.from({ length: 18 }, (_, index) => ({ sourcePath: "", relativePath: `demo-session-${Math.floor(index / 6) + 1}\\sample-image-${String(index + 1).padStart(2, "0")}.png`, session: `demo-session-${Math.floor(index / 6) + 1}`, sizeBytes: 140_000 + index * 43_000, createdAt: new Date(Date.now() - index * 3600_000).toISOString(), status: index % 7 === 0 ? "ignored" : index % 5 === 0 ? "synced" : "pending" }));
}

createRoot(document.getElementById("app")!).render(<React.StrictMode><App /></React.StrictMode>);
