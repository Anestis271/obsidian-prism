// Obsidian Prism -- Ch28 Side Stage Fullscreen Optics & Capture Styles (vendor/side-stage/side-stage-styles.js)
// Pure ASCII, 0 :has(), 100% --ag-prism-* tokens, NEVER paints [data-side-panel-body] (preserves Browser Hole).
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const STYLE_ID = 'ag-prism-side-stage-css';

  const SIDE_STAGE_CSS = [
    '@keyframes ag-ss-rise{from{opacity:0;transform:translate3d(-50%,6px,0);}to{opacity:1;transform:translate3d(-50%,0,0);}}',
    '@keyframes ag-ss-pulse{0%,100%{opacity:.45;}50%{opacity:1;}}',
    'html[data-ag-cs-style]{',
    '& .ag-ss-main-tab{',
    'appearance:none;display:inline-flex;align-items:center;gap:6px;height:26px;max-width:210px;padding:0 10px 0 8px;',
    'margin-right:6px;border-radius:999px;border:1px solid var(--ag-prism-border-default);',
    'background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-primary);cursor:pointer;flex:0 1 auto;min-width:0;',
    'font:500 12px/1 var(--font-sans,system-ui,sans-serif);transition:background-color .14s ease,border-color .14s ease;',
    '&:hover{background:var(--ag-prism-bg-hover);border-color:var(--ag-prism-border-strong);}',
    '&:focus-visible{outline:1.5px solid var(--ag-prism-accent-border);outline-offset:1px;}',
    '& svg{width:13px;height:13px;flex:none;color:var(--ag-prism-text-secondary);}',
    '& .ag-ss-main-lbl{overflow:hidden;white-space:nowrap;mask-image:linear-gradient(90deg,#000 82%,transparent);}}',
    '& .ag-ss-actions{display:inline-flex;align-items:center;gap:5px;margin-left:auto;padding-left:8px;flex:0 0 auto;}',
    '& .ag-ss-btn{',
    'appearance:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:999px;',
    'border:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-secondary);',
    'font:500 11.5px/1 var(--font-sans,system-ui,sans-serif);cursor:pointer;white-space:nowrap;',
    'transition:background-color .14s ease,color .14s ease,border-color .14s ease;',
    '&:hover,&[aria-pressed="true"]{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);border-color:var(--ag-prism-border-default);}',
    '&.is-exit{border-color:var(--ag-prism-border-default);color:var(--ag-prism-text-primary);}',
    '& svg{width:13px;height:13px;flex:none;}}',
    '& .ag-ss-pod{',
    'box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:14px;',
    'background:var(--ag-prism-bg-popover);backdrop-filter:blur(var(--ag-prism-glass-blur)) saturate(135%);',
    'border:1px solid var(--ag-prism-border-default);',
    'box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);',
    'color:var(--ag-prism-text-primary);font-family:var(--font-sans,system-ui,sans-serif);pointer-events:auto;',
    '&[hidden]{display:none !important;}}',
    '& .ag-ss-pod.is-float{',
    'position:fixed;left:50%;bottom:15px;transform:translate3d(-50%,0,0);z-index:9991;width:min(440px,52vw);',
    'animation:ag-ss-rise .16s var(--ag-ease-out,ease-out) both;}',
    '& .ag-ss-hole-slot{',
    'position:relative;z-index:60;box-sizing:border-box;flex:0 0 auto;width:100%;height:72px;padding:4px 12px;display:flex;align-items:center;justify-content:center;',
    'background:var(--ag-prism-bg-elevated);border-top:1px solid var(--ag-prism-border-default);',
    'color:var(--ag-prism-text-primary);font-family:var(--font-sans,system-ui,sans-serif);',
    'transition:height .16s ease,padding .16s ease;',
    '& .ag-ss-pod{width:min(440px,92%);border-radius:12px;padding:4px 10px;gap:3px;box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen);}',
    '& .ag-ss-pod-head{min-height:16px;}& .ag-ss-pod-input,& .ag-ss-pod-act{height:26px;}',
    '&.is-collapsed{height:28px;padding:0 12px;}',
    '&[hidden]{display:none !important;}}',
    '& .ag-ss-slot-bar{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:28px;}',
    '& .ag-ss-slot-toggle{',
    'appearance:none;display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 10px;border-radius:999px;',
    'border:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-muted);',
    'font:500 11px/1 inherit;cursor:pointer;',
    '&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}}',
    '& .ag-ss-pod-head{display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--ag-prism-text-secondary);min-height:18px;}',
    '& .ag-ss-pod-dot{width:7px;height:7px;border-radius:999px;background:var(--ag-prism-status-success);flex:none;}',
    '& .ag-ss-pod-dot.is-run{background:var(--ag-prism-accent);animation:ag-ss-pulse 1.2s ease-in-out infinite;}',
    '& .ag-ss-pod-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;}',
    '& .ag-ss-pod-timer{font:500 11px/1 var(--ag-cs-mono-stack,ui-monospace,monospace);color:var(--ag-prism-text-muted);}',
    '& .ag-ss-pod-row{display:flex;align-items:center;gap:6px;}',
    '& .ag-ss-pod-input{',
    'flex:1 1 auto;min-width:0;height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--ag-prism-border-subtle);',
    'background:var(--ag-prism-bg-card);color:var(--ag-prism-text-primary);font:400 12.5px/1.3 inherit;outline:0;',
    '&:focus{border-color:var(--ag-prism-border-strong);}&::placeholder{color:var(--ag-prism-text-placeholder);}}',
    '& .ag-ss-pod-act{',
    'appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:4px;height:28px;min-width:28px;padding:0 9px;',
    'border-radius:8px;border:1px solid var(--ag-prism-border-default);background:var(--ag-prism-bg-pill);',
    'color:var(--ag-prism-text-primary);font:500 12px/1 inherit;cursor:pointer;flex:none;',
    '&:hover{background:var(--ag-prism-bg-hover);border-color:var(--ag-prism-border-strong);}',
    '&.is-stop{border-color:var(--ag-prism-status-error);color:var(--ag-prism-status-error);}}',
    '& .ag-ss-pod-x{',
    'appearance:none;width:20px;height:20px;padding:0;border:0;border-radius:6px;background:transparent;',
    'color:var(--ag-prism-text-muted);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:13px;',
    '&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}}',
    '& .ag-ss-cap-layer{',
    'position:fixed;inset:0;z-index:9996;pointer-events:auto;cursor:crosshair;background:rgba(10,11,15,.18);user-select:none;}',
    '& .ag-ss-cap-hud{',
    'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9998;display:flex;align-items:center;gap:10px;',
    'padding:7px 12px;border-radius:12px;background:var(--ag-prism-bg-popover);',
    'backdrop-filter:blur(var(--ag-prism-glass-blur));border:1px solid var(--ag-prism-border-default);',
    'box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);',
    'color:var(--ag-prism-text-primary);font:500 12px/1.3 var(--font-sans,system-ui,sans-serif);cursor:default;}',
    '& .ag-ss-cap-box{',
    'position:fixed;box-sizing:border-box;border:2px solid var(--ag-prism-accent);border-radius:8px;',
    'background:var(--ag-prism-accent-soft);pointer-events:none;z-index:9997;}',
    '& .ag-ss-cap-badge{',
    'position:absolute;top:-11px;left:-11px;min-width:22px;height:22px;padding:0 5px;border-radius:999px;',
    'background:var(--ag-prism-bg-popover);border:1.5px solid var(--ag-prism-accent);color:var(--ag-prism-text-primary);',
    'font:600 12px/20px var(--font-sans,system-ui,sans-serif);text-align:center;box-shadow:var(--ag-prism-shadow-surface);}',
    '& .ag-ss-cap-editor{',
    'position:fixed;z-index:9999;width:276px;padding:10px;border-radius:14px;background:var(--ag-prism-bg-popover);',
    'backdrop-filter:blur(var(--ag-prism-glass-blur));border:1px solid var(--ag-prism-border-default);',
    'box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);',
    'display:flex;flex-direction:column;gap:8px;cursor:default;}',
    '& .ag-ss-cap-ta{',
    'width:100%;min-height:60px;box-sizing:border-box;padding:7px 9px;border-radius:8px;',
    'border:1px solid var(--ag-prism-border-default);background:var(--ag-prism-bg-card);',
    'color:var(--ag-prism-text-primary);font:400 12.5px/1.4 var(--font-sans,system-ui,sans-serif);resize:vertical;outline:0;',
    '&:focus{border-color:var(--ag-prism-border-strong);}}',
    '& .ag-ss-cap-row{display:flex;align-items:center;justify-content:flex-end;gap:6px;}',
    '&[data-ag-cs-motion="off"] :is(.ag-ss-pod,.ag-ss-hole-slot,.ag-ss-pod-dot){animation:none !important;transition:none !important;}',
    '&:is([data-ag-cs-perf-mode="performance"],[data-ag-cs-perf-mode="eco"],[data-ag-cs-motion="off"]) :is(.ag-ss-pod,.ag-ss-cap-hud,.ag-ss-cap-editor){backdrop-filter:none !important;}',
    '}',
  ].join('\n');

  const ICONS = {
    chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
    target: ['M12 2v4', 'M12 18v4', 'M2 12h4', 'M18 12h4', 'M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
    pod: ['M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'M7 12h10'],
    exit: ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'],
    send: ['M12 19V5', 'M5 12l7-7 7 7'],
    stop: ['M6 6h12v12H6z'],
  };

  G.__agPrismSideStageCss = SIDE_STAGE_CSS;
  G.__agPrismSideStageStyleId = STYLE_ID;
  G.__agPrismSideStageIcons = ICONS;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__agPrismSideStageCss = SIDE_STAGE_CSS;
    window.__agPrismSideStageStyleId = STYLE_ID;
    window.__agPrismSideStageIcons = ICONS;
  }
  if (typeof module === 'object' && module.exports) module.exports = { STYLE_ID, SIDE_STAGE_CSS, ICONS };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
