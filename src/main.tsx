import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import {
  Archive,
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
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { getInitialLanguage, languageStorageKey, translations, type Language, type Messages } from "./i18n";
import "./styles.css";

type SortKey = "relativePath" | "session" | "sizeBytes" | "createdAt" | "status";
type SortDirection = "asc" | "desc" | "none";
type ItemStatus = "pending" | "synced";
type SelectionMode = "single" | "multi";

interface ImageItem {
  sourcePath: string;
  relativePath: string;
  session: string;
  sizeBytes: number;
  createdAt: string;
  status: ItemStatus;
}

interface LegacyIgnoreRules {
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
  ignoreRules?: LegacyIgnoreRules;
}

interface ScanSummary {
  total: number;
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
  return `${date}T${normalizeTime(time).slice(0, 5)}`;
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
  if (status === "synced") return text.statusSynced;
  return text.statusPending;
}

function statusRank(status: ItemStatus): number {
  return status === "pending" ? 0 : 1;
}

function filterItems(items: ImageItem[], config: AppConfig): { visible: ImageItem[]; summary: ScanSummary } {
  const threshold = getThresholdBytes(config);
  const start = composeDateTime(config.startDate, config.startTime);
  const end = composeDateTime(config.endDate, config.endTime);
  let synced = 0;
  let filtered = 0;
  const visible: ImageItem[] = [];

  for (const item of items) {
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
  const [message, setMessage] = useState(text.readyScan);
  const scanTimer = useRef<number | null>(null);

  const { visible, summary } = useMemo(() => filterItems(allItems, config), [allItems, config]);
  const sortedVisible = useMemo(() => sortItems(visible, sortKey, sortDirection), [visible, sortKey, sortDirection]);
  const pageCount = Math.max(1, Math.ceil(sortedVisible.length / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pagedItems = sortedVisible.slice(safePageIndex * pageSize, safePageIndex * pageSize + pageSize);
  const selectedItems = sortedVisible.filter((item) => selected.has(item.relativePath));
  const selectedPendingCount = selectedItems.filter((item) => item.status === "pending").length;
  const previewItem = selectedItems.find((item) => item.relativePath === lastSelectedPath) ?? selectedItems[0];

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
    const legacyRules = loaded.ignoreRules;
    const cleanConfig = { ...loaded, ignoreRules: undefined };
    setConfig(cleanConfig);
    let migrationMessage = "";
    if (legacyRules && (legacyRules.files.length || legacyRules.sessions.length)) {
      try {
        const result = await call<{ archived: number; errors: string[] }>("archive_source_items", {
          sourceDir: loaded.sourceDir,
          relativePaths: legacyRules.files,
          sessions: legacyRules.sessions,
        });
        migrationMessage = text.legacyArchiveComplete(result.archived, result.errors.length);
      } catch (error) {
        migrationMessage = text.archiveFailed(String(error));
      }
      await call("save_config", { config: cleanConfig });
    }
    await scan(cleanConfig);
    if (migrationMessage) setMessage(migrationMessage);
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
    const result = await call<{ copied: number; skippedExisting: number; errors: string[] }>(
      "sync_images",
      { targetDir: config.targetDir, items, forceOverwrite: config.forceOverwrite },
    );
    setMessage(text.syncComplete(result.copied, result.skippedExisting, result.errors.length));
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

  async function archiveSelected(type: "file" | "session") {
    if (!selectedItems.length) return;
    if (!desktopRuntime) {
      setMessage(text.browserCannotArchive);
      return;
    }
    try {
      const result = await call<{ archived: number; errors: string[] }>("archive_source_items", {
        sourceDir: config.sourceDir,
        relativePaths: type === "file" ? selectedItems.map((item) => item.relativePath) : [],
        sessions: type === "session" ? [...new Set(selectedItems.map((item) => item.session).filter(Boolean))] : [],
      });
      await scan(config);
      setMessage(text.archiveComplete(result.archived, result.errors.length));
    } catch (error) {
      setMessage(text.archiveFailed(String(error)));
    }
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

  function toggleSelection(
    item: ImageItem,
    event: Pick<React.MouseEvent, "shiftKey" | "ctrlKey" | "metaKey">,
    allowDeselect = false,
  ) {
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
      if (allowDeselect && selected.has(relativePath)) {
        setSelected(new Set());
        setLastSelectedPath(null);
        return;
      }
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
        <div className="brand-lockup">
          <div className="product-mark" aria-hidden="true"><Sparkles size={17} /></div>
          <div className="product-copy">
            <div className="brand-row"><span>Codex Image Sync</span><span className="runtime-badge">{desktopRuntime ? text.desktop : text.preview}</span></div>
            <h1>{text.appTitle}</h1>
          </div>
        </div>
        <div className="hero-actions">
          <div className="header-status">
            <span>{text.pending}</span>
            <strong>{summary.pending}</strong>
          </div>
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

      <section className="studio-workspace">
        <aside className="config-rail" aria-label={text.configuration}>
          <div className="rail-heading">
            <div><Settings2 size={15} /><span>{text.configuration}</span></div>
            <button className="quiet-button" onClick={() => updateConfig({ startDate: "", startTime: "00:00:00", endDate: "", endTime: "00:00:00", sizeEnabled: false, sizeValue: "", sizeUnit: "KiB" })}><X size={14} />{text.resetFilters}</button>
          </div>

          <section className="rail-section directory-section" aria-label={text.syncDirectories}>
            <h2>{text.directories}</h2>
            <PathField label={text.source} value={config.sourceDir} onChoose={() => chooseDirectory("source")} onOpen={() => openDirectory(config.sourceDir, text.source)} text={text} />
            <PathField label={text.target} value={config.targetDir} onChoose={() => chooseDirectory("target")} onOpen={() => openDirectory(config.targetDir, text.target)} text={text} />
          </section>

          <section className="rail-section date-section">
            <h2>{text.createdTime}</h2>
            <DateTimeField
              label={text.start}
              placeholder={text.unlimited}
              date={config.startDate}
              time={config.startTime}
              onChange={(value) => updateConfig({ startDate: value.date, startTime: value.time })}
            />
            <DateTimeField
              label={text.end}
              placeholder={text.unlimited}
              date={config.endDate}
              time={config.endTime}
              onChange={(value) => updateConfig({ endDate: value.date, endTime: value.time })}
            />
          </section>

          <section className="rail-section size-filter">
            <h2>{text.fileSize}</h2>
            <div className="size-filter-control">
              <select className="size-operator" aria-label={text.sizeCondition} value={config.sizeOperator} onChange={(event) => updateConfig({ sizeOperator: event.target.value as AppConfig["sizeOperator"] })}>
                <option value="greater">{text.greater}</option>
                <option value="less">{text.less}</option>
              </select>
              <label className="size-value-field">
                <span className="visually-hidden">{text.sizeValue}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  aria-label={text.sizeValue}
                  value={config.sizeValue}
                  onChange={(event) => {
                    const sizeValue = event.target.value;
                    void updateConfig({ sizeValue, sizeEnabled: Boolean(sizeValue.trim()) });
                  }}
                  placeholder={text.anySize}
                />
                <span className="size-unit" aria-hidden="true">{config.sizeUnit}</span>
              </label>
            </div>
          </section>

          <section className="rail-section strategy-section">
            <h2>{text.strategy}</h2>
            <label className="check-row"><input type="checkbox" checked={config.forceOverwrite} onChange={(event) => updateConfig({ forceOverwrite: event.target.checked })} /><span>{text.forceOverwrite}</span></label>
            <label className="check-row"><input type="checkbox" checked={config.showHiddenItems} onChange={(event) => updateConfig({ showHiddenItems: event.target.checked })} /><span>{text.showProcessed}</span></label>
          </section>
        </aside>

        <div className="table-panel">
          <div className="table-toolbar">
            <div className="panel-title"><Search size={16} /><span>{text.imageList}</span><span className="result-count">{sortedVisible.length}</span></div>
            <span className="visually-hidden" aria-live="polite" aria-atomic="true">{text.selectionCount(selected.size)}</span>
            <div className="toolbar-actions">
              <div className="segmented">
                <button aria-pressed={selectionMode === "single"} className={selectionMode === "single" ? "active" : ""} onClick={() => changeSelectionMode("single")}>{text.single}</button>
                <button aria-pressed={selectionMode === "multi"} className={selectionMode === "multi" ? "active" : ""} onClick={() => changeSelectionMode("multi")}>{text.multi}</button>
              </div>
              <button onClick={selectPage}>{text.selectAll}</button>
              <button onClick={invertPageSelection}>{text.invertSelection}</button>
              <button onClick={clearSelection} disabled={!selected.size}>{text.clearSelection}</button>
              <span className="toolbar-divider" aria-hidden="true" />
              <button onClick={() => archiveSelected("file")} disabled={!selected.size}><Archive size={14} />{text.archiveFile}</button>
              <button onClick={() => archiveSelected("session")} disabled={!selectedItems.some((item) => item.session)}>{text.archiveSession}</button>
              <span className="toolbar-divider" aria-hidden="true" />
              <button className="danger-action" onClick={deleteSelectedOriginals} disabled={!selected.size}><Trash2 size={14} />{text.deleteOriginal}</button>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th className="check-col"><span className="visually-hidden">{text.selection}</span></th><Sortable label={text.file} column="relativePath" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.session} column="session" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.size} column="sizeBytes" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.status} column="status" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /><Sortable label={text.time} column="createdAt" sortKey={sortKey} direction={sortDirection} onSort={toggleSort} /></tr></thead>
              <tbody>
                {pagedItems.length ? pagedItems.map((item) => (
                  <tr key={item.relativePath} className={selected.has(item.relativePath) ? "selected" : ""} aria-selected={selected.has(item.relativePath)} onClick={(event) => toggleSelection(item, event)}>
                    <td className="row-select-cell">
                      <label className="row-select-target" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(item.relativePath)}
                        aria-label={text.selectFile(item.relativePath)}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleSelection(item, event, true);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            event.stopPropagation();
                            toggleSelection(
                              item,
                              {
                                shiftKey: event.shiftKey,
                                ctrlKey: event.ctrlKey,
                                metaKey: event.metaKey,
                              },
                              true,
                            );
                          }
                        }}
                        onChange={(event) => event.stopPropagation()}
                        />
                      </label>
                    </td>
                    <td className="path-cell" title={item.relativePath}>{item.relativePath}</td>
                    <td title={item.session}>{item.session}</td>
                    <td>{formatSize(item.sizeBytes)}</td>
                    <td><span className={`status ${item.status}`}>{statusText(item.status, text)}</span></td>
                    <td>{item.createdAt.replace("T", " ").slice(0, 19)}</td>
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
        <span className="status-message" role="status" aria-live="polite" aria-atomic="true"><span className="status-pulse" aria-hidden="true" />{message}</span>
        <div className="mini-stats">
          <Stat label={text.total} value={summary.total} />
          <Stat label={text.synced} value={summary.synced} />
          <Stat label={text.filtered} value={summary.filtered} />
          <Stat label={text.pending} value={summary.pending} accent />
          <Stat label={text.shown} value={summary.visible} />
        </div>
      </footer>
    </main>
  );
}

function PathField({ label, value, onChoose, onOpen, text }: { label: string; value: string; onChoose: () => void; onOpen: () => void; text: Messages }) {
  return (
    <div className="path-field">
      <div className="path-field-heading">
        <span className="path-label">{label}</span>
        <button onClick={onChoose}><FolderOpen size={14} />{text.choose}</button>
      </div>
      <div className="path-field-value">
        <code title={value}>{winPath(value || text.notSelected)}</code>
        <button className="icon-button" aria-label={text.openFolder(label)} title={text.openFolder(label)} onClick={onOpen} disabled={!value.trim()}><ExternalLink size={14} /></button>
      </div>
    </div>
  );
}

function DateTimeField({
  label,
  placeholder,
  date,
  time,
  onChange,
}: {
  label: string;
  placeholder: string;
  date: string;
  time: string;
  onChange: (value: { date: string; time: string }) => void;
}) {
  const value = composeDateTimeInput(date, time);

  return (
    <label className="datetime-field">
      <span>{label}</span>
      <span className="datetime-control">
        <input
          className="datetime-display"
          type="datetime-local"
          step={60}
          value={value}
          aria-label={`${label}: ${placeholder}`}
          onInput={(event) => {
            const [nextDate = "", nextTime = ""] = event.currentTarget.value.split("T");
            onChange({ date: nextDate, time: normalizeTime(nextTime) });
          }}
        />
        {!date && <span className="datetime-empty" aria-hidden="true">{placeholder}</span>}
      </span>
    </label>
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

function makeDemoItems(): ImageItem[] {
  return Array.from({ length: 18 }, (_, index) => ({ sourcePath: "", relativePath: `demo-session-${Math.floor(index / 6) + 1}\\sample-image-${String(index + 1).padStart(2, "0")}.png`, session: `demo-session-${Math.floor(index / 6) + 1}`, sizeBytes: 140_000 + index * 43_000, createdAt: new Date(Date.now() - index * 3600_000).toISOString(), status: index % 5 === 0 ? "synced" : "pending" }));
}

createRoot(document.getElementById("app")!).render(<React.StrictMode><App /></React.StrictMode>);
