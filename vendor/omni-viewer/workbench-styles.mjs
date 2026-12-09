// Obsidian Prism — Omni Workbench Stylesheet (extracted from workbench-page.mjs)
export const WORKBENCH_CSS = `
:root {
  color-scheme: dark;
  --wb-r-sm: 4px; --wb-r-md: 6px; --wb-r-lg: 10px;
  --wb-bg: #0B0B0E; --wb-surface: #121318; --wb-panel: #171820; --wb-elevated: #1D1E28;
  --wb-border: rgba(255,255,255,0.08); --wb-border-strong: rgba(255,255,255,0.14);
  --wb-fg: #F2F2F5; --wb-fg-sec: #C4C4CE; --wb-muted: #8A8A98;
  --wb-accent: #669DF6; --wb-accent-ink: #8AB4F8; --wb-accent-fg: #0B0D13; --wb-accent-soft: rgba(102,157,246,0.15);
  --wb-checker-a: #161820; --wb-checker-b: #1F222D;
  --wb-font-sans: "Google Sans", "Google Sans Text", Inter, "Segoe UI Variable", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif;
  --wb-font-mono: "JetBrains Mono", "Cascadia Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
html[data-wb-palette="warm"]:not([data-wb-theme="light"]),
html[data-wb-palette="claude"]:not([data-wb-theme="light"]) {
  --wb-bg: #141413; --wb-surface: #1B1A18; --wb-panel: #22201D; --wb-elevated: #292623;
  --wb-border: rgba(245,240,230,0.09); --wb-border-strong: rgba(245,240,230,0.16);
  --wb-fg: #F2EFE9; --wb-fg-sec: #CEC8BC; --wb-muted: #A39E93;
  --wb-accent: #D97757; --wb-accent-ink: #EE9B7E; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(217,119,87,0.16);
  --wb-checker-a: #1A1917; --wb-checker-b: #24221F;
}
html[data-wb-theme="light"] {
  color-scheme: light;
  --wb-bg: #F4F7FB; --wb-surface: #FFFFFF; --wb-panel: #EEF3FA; --wb-elevated: #E5ECF6;
  --wb-border: rgba(15,23,42,0.11); --wb-border-strong: rgba(15,23,42,0.18);
  --wb-fg: #0F172A; --wb-fg-sec: #334155; --wb-muted: #516076;
  --wb-accent: #2563EB; --wb-accent-ink: #1D4ED8; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(37,99,235,0.11);
  --wb-checker-a: #E8EEF6; --wb-checker-b: #F8FAFC;
}
html[data-wb-theme="light"][data-wb-light-preset="alabaster"],
html[data-wb-theme="light"][data-wb-palette="warm"],
html[data-wb-theme="light"][data-wb-palette="claude"] {
  --wb-bg: #F6F4EE; --wb-surface: #FFFFFF; --wb-panel: #EFECE3; --wb-elevated: #E6E1D5;
  --wb-border: rgba(42,32,20,0.12); --wb-border-strong: rgba(42,32,20,0.20);
  --wb-fg: #1C1814; --wb-fg-sec: #3F3830; --wb-muted: #5F564B;
  --wb-accent: #C25934; --wb-accent-ink: #9A3412; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(194,89,52,0.12);
  --wb-checker-a: #EAE5DA; --wb-checker-b: #FAF8F3;
}
html[data-wb-accent="cobalt"] { --wb-accent: #669DF6; --wb-accent-ink: #8AB4F8; --wb-accent-fg: #0B0D13; --wb-accent-soft: rgba(102,157,246,0.16); }
html[data-wb-theme="light"][data-wb-accent="cobalt"] { --wb-accent: #2563EB; --wb-accent-ink: #1D4ED8; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(37,99,235,0.12); }
html[data-wb-accent="iris"] { --wb-accent: #A58AF8; --wb-accent-ink: #BBA6FF; --wb-accent-fg: #120E1F; --wb-accent-soft: rgba(165,138,248,0.16); }
html[data-wb-theme="light"][data-wb-accent="iris"] { --wb-accent: #7C3AED; --wb-accent-ink: #6D28D9; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(124,58,237,0.12); }
html[data-wb-accent="amber"] { --wb-accent: #F2B84B; --wb-accent-ink: #F6CB75; --wb-accent-fg: #14120E; --wb-accent-soft: rgba(242,184,75,0.16); }
html[data-wb-theme="light"][data-wb-accent="amber"] { --wb-accent: #D97706; --wb-accent-ink: #92400E; --wb-accent-fg: #FFFFFF; --wb-accent-soft: rgba(217,119,6,0.12); }
html[data-wb-accent="mono"] { --wb-accent: #D4D7E0; --wb-accent-ink: #E2E5EE; --wb-accent-fg: #0E0F14; --wb-accent-soft: rgba(212,215,224,0.14); }
html[data-wb-theme="light"][data-wb-accent="mono"] { --wb-accent: #334155; --wb-accent-ink: #1E293B; --wb-accent-fg: #F8FAFC; --wb-accent-soft: rgba(51,65,85,0.11); }
html[data-wb-corners="sharp"] { --wb-r-sm: 2px; --wb-r-md: 4px; --wb-r-lg: 6px; }
html[data-wb-corners="soft"] { --wb-r-sm: 6px; --wb-r-md: 10px; --wb-r-lg: 14px; }

* { box-sizing: border-box; }
html, body {
  margin: 0; padding: 0; width: 100%; height: 100%; min-height: 100vh; overflow: hidden;
  background: var(--wb-bg); color: var(--wb-fg);
  font-family: var(--wb-font-sans); font-size: 12.5px; line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}
#wb-app { display: flex; flex-direction: column; width: 100%; height: 100%; min-height: 100vh; }
#wb-topbar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 38px; padding: 4px 10px; background: var(--wb-surface);
  border-bottom: 1px solid var(--wb-border); flex-shrink: 0; flex-wrap: wrap;
}
.wb-top-left, .wb-top-right { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.wb-top-left { flex: 1 1 auto; overflow: hidden; }
.wb-badge {
  display: inline-flex; align-items: center; height: 19px; padding: 0 6px;
  border-radius: var(--wb-r-sm); background: var(--wb-accent-soft); color: var(--wb-accent-ink);
  font-family: var(--wb-font-mono); font-size: 10px; font-weight: 600; letter-spacing: 0.04em; flex-shrink: 0;
}
.wb-filename {
  font-weight: 600; font-size: 12.5px; color: var(--wb-fg);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: min(280px, 46vw);
}
.wb-pill {
  display: inline-flex; align-items: center; height: 20px; padding: 0 7px;
  border-radius: 999px; border: 1px solid var(--wb-border); background: var(--wb-panel);
  color: var(--wb-muted); font-family: var(--wb-font-mono); font-size: 10.5px;
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.wb-sandbox-badge {
  display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px;
  border-radius: 999px; border: 1px solid var(--wb-border-strong); background: var(--wb-panel);
  color: var(--wb-muted); font-size: 10.5px; font-weight: 500; letter-spacing: 0.01em;
  white-space: nowrap; user-select: none;
}
.wb-seg {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px;
  background: var(--wb-panel); border: 1px solid var(--wb-border); border-radius: var(--wb-r-md);
}
.wb-btn, .wb-seg-btn, .wb-select, .wb-input {
  height: 24px; padding: 0 8px; border-radius: var(--wb-r-sm);
  border: 1px solid var(--wb-border); background: var(--wb-surface); color: var(--wb-fg-sec);
  font-family: inherit; font-size: 11.5px; font-weight: 500; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease; white-space: nowrap;
}
.wb-seg-btn { height: 20px; border: 0; background: transparent; padding: 0 7px; font-size: 11px; }
.wb-btn:hover:not(:disabled), .wb-seg-btn:hover:not(:disabled) { background: var(--wb-elevated); color: var(--wb-fg); }
.wb-btn:disabled, .wb-seg-btn:disabled { opacity: 0.42; cursor: not-allowed; pointer-events: none; }
.wb-btn[data-active="1"], .wb-seg-btn[data-active="1"] {
  background: var(--wb-accent-soft); color: var(--wb-accent-ink); border-color: transparent; font-weight: 600;
}
.wb-select option { background: var(--wb-surface); color: var(--wb-fg); }
.wb-input { cursor: text; outline: none; background: var(--wb-panel); color: var(--wb-fg); }
.wb-input:focus { border-color: var(--wb-accent); }
.wb-mono-readout {
  font-family: var(--wb-font-mono); font-size: 11px; font-variant-numeric: tabular-nums;
  color: var(--wb-fg-sec); padding: 0 4px;
}

#wb-stage { position: relative; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
#wb-toast {
  position: fixed; right: 12px; bottom: 12px; z-index: 99; padding: 5px 10px;
  border-radius: var(--wb-r-md); background: var(--wb-fg); color: var(--wb-bg);
  font-size: 11.5px; font-weight: 500; opacity: 0; pointer-events: none;
  transform: translateY(6px); transition: opacity 150ms ease, transform 150ms ease;
}
#wb-toast[data-open="1"] { opacity: 0.96; transform: translateY(0); }

/* Media (Video & Audio) */
.wb-media-wrap { display: flex; flex-direction: column; width: 100%; height: 100%; min-height: 0; }
.wb-video-viewport {
  flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center;
  background: #050507; padding: 8px; overflow: hidden;
}
.wb-video { max-width: 100%; max-height: 100%; border-radius: var(--wb-r-md); outline: none; background: #000; }
.wb-audio-viewport {
  flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 14px; padding: 20px;
}
.wb-wave-card {
  width: min(100%, 760px); background: var(--wb-surface); border: 1px solid var(--wb-border);
  border-radius: var(--wb-r-lg); padding: 16px; display: flex; flex-direction: column; gap: 12px;
}
.wb-wave-canvas { width: 100%; height: 112px; display: block; cursor: ew-resize; border-radius: var(--wb-r-sm); background: var(--wb-panel); }
.wb-audio-el { width: 100%; height: 34px; }
.wb-media-deck {
  flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; padding: 8px 10px;
  background: var(--wb-surface); border-top: 1px solid var(--wb-border);
}
.wb-toolbar-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.wb-markers { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-height: 22px; }
.wb-marker-chip {
  display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px;
  border-radius: 999px; background: var(--wb-panel); border: 1px solid var(--wb-border);
  color: var(--wb-fg); font-family: var(--wb-font-mono); font-size: 10.5px; cursor: pointer;
}
.wb-marker-chip:hover { border-color: var(--wb-accent); color: var(--wb-accent); }

/* SVG / Image / Mermaid Pan-Zoom Canvas */
.wb-panzoom-viewport {
  position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden;
  cursor: grab; user-select: none; touch-action: none;
}
.wb-panzoom-viewport:active { cursor: grabbing; }
.wb-panzoom-viewport[data-backdrop="checker"],
.wb-panzoom-viewport[data-backdrop="checker-light"],
.wb-panzoom-viewport[data-backdrop="checker-dark"] {
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
.wb-panzoom-viewport[data-backdrop="checker"] {
  background-color: var(--wb-checker-a);
  background-image:
    linear-gradient(45deg, var(--wb-checker-b) 25%, transparent 25%),
    linear-gradient(-45deg, var(--wb-checker-b) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, var(--wb-checker-b) 75%),
    linear-gradient(-45deg, transparent 75%, var(--wb-checker-b) 75%);
}
.wb-panzoom-viewport[data-backdrop="checker-light"] {
  background-color: #E2E8F0;
  background-image:
    linear-gradient(45deg, #F8FAFC 25%, transparent 25%),
    linear-gradient(-45deg, #F8FAFC 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #F8FAFC 75%),
    linear-gradient(-45deg, transparent 75%, #F8FAFC 75%);
}
.wb-panzoom-viewport[data-backdrop="checker-dark"] {
  background-color: #14161E;
  background-image:
    linear-gradient(45deg, #212531 25%, transparent 25%),
    linear-gradient(-45deg, #212531 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #212531 75%),
    linear-gradient(-45deg, transparent 75%, #212531 75%);
}
.wb-panzoom-viewport[data-backdrop="dark"] { background: #090A0F; }
.wb-panzoom-viewport[data-backdrop="light"] { background: #F8FAFC; }
.wb-panzoom-layer {
  position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform;
  display: inline-flex; align-items: center; justify-content: center;
}
.wb-panzoom-layer > img, .wb-panzoom-layer > svg { display: block; max-width: none; max-height: none; }

/* HTML Responsive Sandbox & PDF */
.wb-sandbox-shell {
  flex: 1 1 auto; min-height: 0; display: flex; width: 100%; height: 100%; overflow: hidden;
  background: var(--wb-bg);
}
.wb-sandbox-preview-pane {
  flex: 1 1 auto; min-width: 0; height: 100%; display: flex; justify-content: center;
  align-items: stretch; padding: 8px; overflow: auto;
}
.wb-sandbox-frame-wrap {
  width: 100%; height: 100%; background: #FFFFFF; border: 1px solid var(--wb-border-strong);
  border-radius: var(--wb-r-md); overflow: hidden; transition: width 160ms ease; flex-shrink: 0;
}
.wb-sandbox-frame, .wb-pdf-frame { width: 100%; height: 100%; border: 0; display: block; background: #FFF; }
.wb-source-pane {
  flex: 1 1 50%; min-width: 0; height: 100%; overflow: auto; background: var(--wb-surface);
  border-left: 1px solid var(--wb-border); padding: 10px 12px;
  font-family: var(--wb-font-mono); font-size: 12px; line-height: 1.55; white-space: pre; tab-size: 2;
}
.wb-source-pane[data-wrap="1"] { white-space: pre-wrap; word-break: break-word; }

/* Table (CSV / TSV / JSONL) */
.wb-table-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 10px; background: var(--wb-surface); border-bottom: 1px solid var(--wb-border); flex-wrap: wrap;
}
.wb-table-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; background: var(--wb-bg); }
.wb-table { width: max-content; min-width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12px; }
.wb-table th, .wb-table td {
  padding: 5px 10px; border-bottom: 1px solid var(--wb-border); border-right: 1px solid var(--wb-border);
  text-align: left; max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.wb-table th {
  position: sticky; top: 0; z-index: 2; background: var(--wb-panel); color: var(--wb-fg);
  font-weight: 600; cursor: pointer; user-select: none;
}
.wb-table th:hover { background: var(--wb-elevated); }
.wb-table th.wb-col-idx, .wb-table td.wb-col-idx {
  position: sticky; left: 0; z-index: 1; background: var(--wb-surface); color: var(--wb-muted);
  font-family: var(--wb-font-mono); font-size: 11px; text-align: right; width: 48px; min-width: 48px;
}
.wb-table th.wb-col-idx { z-index: 3; background: var(--wb-panel); cursor: default; }
.wb-table tbody tr:hover td { background: var(--wb-accent-soft); }

/* Font Specimen Waterfall */
.wb-font-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.wb-font-row {
  padding: 10px 12px; border-radius: var(--wb-r-md); background: var(--wb-surface);
  border: 1px solid var(--wb-border); display: flex; flex-direction: column; gap: 4px;
}
.wb-font-size-tag { font-family: var(--wb-font-mono); font-size: 10.5px; color: var(--wb-muted); }
.wb-font-sample { color: var(--wb-fg); word-break: break-word; line-height: 1.35; }
.wb-glyph-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 4px;
}
.wb-glyph-cell {
  height: 38px; display: flex; align-items: center; justify-content: center;
  background: var(--wb-surface); border: 1px solid var(--wb-border); border-radius: var(--wb-r-sm);
  font-size: 18px; color: var(--wb-fg);
}
.wb-empty {
  flex: 1 1 auto; display: flex; align-items: center; justify-content: center;
  color: var(--wb-muted); font-size: 12.5px; padding: 24px; text-align: center;
}
`;
