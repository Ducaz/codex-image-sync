# Shared UI Components

Framework: React 19 + TypeScript. Component library: custom CSS with Lucide icons and React DayPicker.

There is no dedicated shared component directory. The reusable presentational components are colocated in `src/main.tsx`.

## PathField

- File: `src/main.tsx`
- Description: Labeled source/target path row with choose and open-folder actions.
- Key props: `label`, `value`, `onChoose`, `onOpen`, `text`.

## DateTimeField

- File: `src/main.tsx`
- Description: Read-only date/time trigger with localized calendar, time input, quick ranges, and clear/done actions.
- Key props: field value, open state, callbacks, language, translations.

## Stat

- File: `src/main.tsx`
- Description: Compact footer statistic with optional accent treatment.

## Sortable

- File: `src/main.tsx`
- Description: Sortable table header control using Lucide chevrons.

## PreviewPanel

- File: `src/main.tsx`
- Description: Selected image preview stage with status and file metadata.

### Full source code

```tsx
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
```

