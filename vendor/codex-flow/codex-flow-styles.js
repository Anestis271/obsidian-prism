// Obsidian Prism -- Ch27 Codex Flow Stylesheet (vendor/codex-flow/codex-flow-styles.js)
// Pure ASCII, 0 :has(), 100% --ag-prism-* semantic tokens, 0 cold-blue overrides.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const STYLE_ID = 'ag-prism-codex-flow-css';

  const CODEX_FLOW_CSS = [
    '@keyframes ag-cf-fade-in{from{opacity:0;transform:translate3d(0,3px,0);}to{opacity:1;transform:translate3d(0,0,0);}}',
    '@keyframes ag-cf-lb-in{from{opacity:0;transform:scale(.985);}to{opacity:1;transform:scale(1);}}',
    'html[data-ag-cs-style][data-ag-cs-codex-flow="on"]{',
    '& :is([data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="artifact-view"]) :not(pre)>code,& .ag-prism-thought-code{background:var(--ag-prism-bg-pill)!important;border:0!important;box-shadow:none!important;border-radius:5px!important;padding:1.5px 5px!important;color:var(--ag-prism-text-primary)!important;}',
    '& :is([data-testid="entity-pill"],.inline-pill,.ag-prism-thought-file-pill){background:var(--ag-prism-bg-pill)!important;border:0!important;box-shadow:none!important;border-radius:6px!important;padding:1px 6px!important;color:var(--ag-prism-text-primary)!important;&:hover{background:var(--ag-prism-bg-hover)!important;border:0!important;}}',
    '& [data-testid="conversation-view"] :is([data-testid="tool-call-row"],[data-ag-tool-row="1"],[data-testid="view-file-step"]){background:transparent!important;border:0!important;box-shadow:none!important;color:var(--ag-prism-text-muted)!important;font-size:12.5px!important;line-height:1.45!important;&:hover{color:var(--ag-prism-text-secondary)!important;}}',
    '& :is([data-testid="planner-response-text"],[data-testid="agent-response"]){& :is(p,li,blockquote){line-height:1.68;letter-spacing:.004em;}& :is(p+p,ul+p,p+ul,ol+p,p+ol){margin-top:.72em;}& li+li{margin-top:.32em;}}',
    '}',
    'html[data-ag-cs-style]{',
    '& [data-ag-cf-hidden="1"]{display:none!important;}',
    '& .ag-cf-group-bar{appearance:none;display:inline-flex;align-items:center;gap:6px;max-width:100%;margin:2px 0;padding:2px 7px;border:0;border-radius:6px;background:transparent;color:var(--ag-prism-text-muted);font-family:var(--font-sans,system-ui,sans-serif);font-size:12.5px;line-height:1.45;font-weight:450;font-variant-numeric:tabular-nums;cursor:pointer;user-select:none;text-align:left;transition:background-color .13s ease,color .13s ease;animation:ag-cf-fade-in .14s var(--ag-ease-out,ease-out) both;&:hover{background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-secondary);}&:focus-visible{outline:1.5px solid var(--ag-prism-accent-border);outline-offset:1px;}&[aria-expanded="true"] .ag-cf-group-chev{transform:rotate(180deg);}}',
    '& .ag-cf-group-txt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '& .ag-cf-group-chev{width:13px;height:13px;flex:none;opacity:.72;transition:transform .14s var(--ag-ease-out,ease-out);}',
    '& .ag-cf-gallery{display:flex;flex-direction:column;align-items:flex-start;width:100%;max-width:600px;margin:8px 0 6px;box-sizing:border-box;font-family:var(--font-sans,system-ui,sans-serif);contain:layout style;}',
    '& .ag-cf-gal-toggle{appearance:none;display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border:0;border-radius:7px;background:transparent;color:var(--ag-prism-text-muted);font-size:12px;line-height:1.4;font-weight:450;cursor:pointer;user-select:none;transition:background-color .13s ease,color .13s ease;&:hover{background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-secondary);}& svg{width:13px;height:13px;flex:none;opacity:.78;}&[aria-expanded="true"] .ag-cf-gal-chev{transform:rotate(180deg);}}',
    '& .ag-cf-gal-chev{transition:transform .14s var(--ag-ease-out,ease-out);}',
    '& .ag-cf-gal-body{position:relative;display:flex;flex-direction:column;align-items:center;max-width:100%;margin-top:4px;&[hidden]{display:none!important;}}',
    '& .ag-cf-gal-grid{display:flex;flex-wrap:wrap;gap:8px;max-width:592px;align-self:flex-start;}',
    '& .ag-cf-thumb{appearance:none;position:relative;width:92px;height:92px;padding:0;margin:0;flex:none;overflow:hidden;border-radius:10px;border:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-card);cursor:zoom-in;display:flex;align-items:center;justify-content:center;box-sizing:border-box;transition:transform .15s var(--ag-ease-out,ease-out),border-color .14s ease;&:hover{transform:translateY(-1px) scale(1.02);border-color:var(--ag-prism-border-strong);}&:focus-visible{outline:2px solid var(--ag-prism-accent);outline-offset:1px;}& img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;border-radius:inherit;}}',
    '& .ag-cf-thumb-fallback{font-size:11px;color:var(--ag-prism-text-muted);padding:6px;text-align:center;line-height:1.3;}',
    '& .ag-cf-gal-more{appearance:none;position:relative;z-index:2;margin-top:-12px;height:24px;padding:0 12px;display:inline-flex;align-items:center;justify-content:center;gap:4px;border-radius:999px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-surface);color:var(--ag-prism-text-secondary);font-size:11.5px;font-weight:500;line-height:1;cursor:pointer;backdrop-filter:blur(var(--ag-prism-glass-blur));transition:background-color .13s ease,color .13s ease,transform .13s ease;&:hover{background:var(--ag-prism-bg-elevated);color:var(--ag-prism-text-primary);transform:translateY(-1px);}}',
    '& .ag-cf-lightbox{position:fixed;inset:0;z-index:9992;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:rgba(9,10,14,.74);backdrop-filter:blur(var(--ag-prism-glass-blur));font-family:var(--font-sans,system-ui,sans-serif);color:var(--ag-prism-text-primary);user-select:none;animation:ag-cf-lb-in .15s var(--ag-ease-out,ease-out) both;}',
    '&[data-ag-cs-theme="light"] .ag-cf-lightbox{background:rgba(15,23,42,.38);}',
    '& .ag-cf-lb-top{position:fixed;top:18px;right:20px;z-index:4;display:inline-flex;align-items:center;gap:4px;padding:4px;border-radius:999px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);}',
    '& .ag-cf-lb-stage{position:relative;width:88vw;height:78vh;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:14px;background:transparent;border:0;box-shadow:none;}',
    '& .ag-cf-lb-img{max-width:100%;max-height:100%;object-fit:contain;border-radius:10px;transform-origin:center center;will-change:transform;cursor:grab;box-shadow:var(--ag-prism-shadow-popover);&[data-dragging="1"]{cursor:grabbing;}}',
    '& .ag-cf-lb-split{display:flex;align-items:center;justify-content:center;gap:14px;width:100%;height:100%;}',
    '& .ag-cf-lb-split-pane{flex:1 1 0;min-width:0;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px;& img{max-width:100%;max-height:100%;object-fit:contain;border-radius:10px;}}',
    '& .ag-cf-lb-wipe{position:relative;max-width:100%;max-height:100%;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px;}',
    '& .ag-cf-lb-wipe-base{display:block;max-width:86vw;max-height:76vh;object-fit:contain;}',
    '& .ag-cf-lb-wipe-over{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;}',
    '& .ag-cf-lb-wipe-rail{position:absolute;top:0;bottom:0;width:2px;background:var(--ag-prism-text-primary);cursor:ew-resize;z-index:3;box-shadow:0 0 8px rgba(0,0,0,.55);}',
    '& .ag-cf-lb-wipe-knob{position:absolute;top:50%;left:50%;width:26px;height:26px;transform:translate(-50%,-50%);border-radius:999px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-strong);display:flex;align-items:center;justify-content:center;color:var(--ag-prism-text-primary);font-size:11px;box-shadow:var(--ag-prism-shadow-surface);}',
    '& .ag-cf-lb-hud{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:4;display:inline-flex;align-items:center;gap:4px;padding:5px 8px;border-radius:999px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);backdrop-filter:blur(var(--ag-prism-glass-blur));}',
    '& .ag-cf-lb-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;min-width:28px;padding:0 9px;border:0;border-radius:999px;background:transparent;color:var(--ag-prism-text-secondary);font-family:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .12s ease,color .12s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}&[data-active="1"]{background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-primary);}& svg{width:14px;height:14px;flex:none;}}',
    '& .ag-cf-lb-sep{width:1px;height:16px;margin:0 2px;background:var(--ag-prism-border-subtle);flex:none;}',
    '& .ag-cf-lb-meta{font-size:11.5px;color:var(--ag-prism-text-muted);padding:0 6px;font-variant-numeric:tabular-nums;white-space:nowrap;}',
    '& .ag-cf-lb-nav{appearance:none;position:fixed;top:50%;transform:translateY(-50%);z-index:4;width:36px;height:36px;border-radius:999px;border:1px solid var(--ag-prism-border-default);background:var(--ag-prism-bg-popover);color:var(--ag-prism-text-primary);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-surface);transition:background-color .13s ease;&:hover{background:var(--ag-prism-bg-elevated);}&.is-prev{left:18px;}&.is-next{right:18px;}}',
    '&[data-ag-cs-motion="off"] :is(.ag-cf-group-bar,.ag-cf-thumb,.ag-cf-gal-more,.ag-cf-lightbox){animation:none!important;transition:none!important;}',
    '&:is([data-ag-cs-perf-mode="performance"],[data-ag-cs-perf-mode="eco"],[data-ag-cs-motion="off"]) :is(.ag-cf-lightbox,.ag-cf-lb-hud,.ag-cf-gal-more){backdrop-filter:none!important;}',
    '}',
    '@media (prefers-reduced-motion:reduce){:root:not([data-ag-cs-ignore-rm="1"]) :is(.ag-cf-group-bar,.ag-cf-thumb,.ag-cf-gal-more,.ag-cf-lightbox){animation:none!important;transition:none!important;}}',
  ].join('\n');

  G.__agPrismCodexFlowCss = CODEX_FLOW_CSS;
  G.__agPrismCodexFlowStyleId = STYLE_ID;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__agPrismCodexFlowCss = CODEX_FLOW_CSS;
    window.__agPrismCodexFlowStyleId = STYLE_ID;
  }
  if (typeof module === 'object' && module.exports) module.exports = { STYLE_ID, CODEX_FLOW_CSS };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
