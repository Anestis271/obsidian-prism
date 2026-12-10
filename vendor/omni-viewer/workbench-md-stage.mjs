// Obsidian Prism — M5 Node-Side Zero-innerHTML Editorial Markdown Stage (<= 550 lines)
export function createWorkbenchMdStage({ el, tr, copyPlainText, showToast, formatBytes }) {
  const SAFE_HREF_RE = /^(?:https?:\/\/|mailto:|#|\/(?!\/)|\.\.?\/)/i;
  const ALERT_TYPES = new Set(['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION']);

  function splitFrontmatter(rawText) {
    const norm = String(rawText || '').replace(/\r\n?/g, '\n');
    if (!norm.startsWith('---\n')) return { fmEntries: [], body: norm };
    const closeIdx = norm.indexOf('\n---', 4);
    if (closeIdx < 0 || closeIdx > 4096) return { fmEntries: [], body: norm };
    const afterClose = norm.slice(closeIdx + 4);
    if (afterClose && afterClose[0] !== '\n') return { fmEntries: [], body: norm };
    const block = norm.slice(4, closeIdx);
    const entries = [];
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const colon = trimmed.indexOf(':');
      if (colon > 0) {
        entries.push({ k: trimmed.slice(0, colon).trim(), v: trimmed.slice(colon + 1).trim() });
      }
    }
    return { fmEntries: entries, body: afterClose.replace(/^\n/, '') };
  }

  function appendInlineRuns(parent, raw) {
    const text = String(raw || '');
    let i = 0;
    let buf = '';
    const flush = () => {
      if (buf) {
        parent.appendChild(document.createTextNode(buf));
        buf = '';
      }
    };
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\' && i + 1 < text.length) {
        buf += text[i + 1];
        i += 2;
        continue;
      }
      if (ch === '`') {
        const end = text.indexOf('`', i + 1);
        if (end > i + 1) {
          flush();
          parent.appendChild(el('code', 'wb-md-inline-code', text.slice(i + 1, end)));
          i = end + 1;
          continue;
        }
      }
      if ((text[i] === '*' && text[i + 1] === '*') || (text[i] === '_' && text[i + 1] === '_')) {
        const marker = text.slice(i, i + 2);
        const end = text.indexOf(marker, i + 2);
        if (end > i + 2) {
          flush();
          const strong = el('strong', 'wb-md-strong');
          appendInlineRuns(strong, text.slice(i + 2, end));
          parent.appendChild(strong);
          i = end + 2;
          continue;
        }
      }
      if (text[i] === '~' && text[i + 1] === '~') {
        const end = text.indexOf('~~', i + 2);
        if (end > i + 2) {
          flush();
          const del = el('del', 'wb-md-del');
          appendInlineRuns(del, text.slice(i + 2, end));
          parent.appendChild(del);
          i = end + 2;
          continue;
        }
      }
      if ((ch === '*' || ch === '_') && text[i + 1] !== ' ') {
        const end = text.indexOf(ch, i + 1);
        if (end > i + 1 && text[end - 1] !== ' ') {
          flush();
          const em = el('em', 'wb-md-em');
          appendInlineRuns(em, text.slice(i + 1, end));
          parent.appendChild(em);
          i = end + 1;
          continue;
        }
      }
      if (ch === '[') {
        const mid = text.indexOf('](', i + 1);
        if (mid > i) {
          const close = text.indexOf(')', mid + 2);
          if (close > mid + 2) {
            const label = text.slice(i + 1, mid);
            const href = text.slice(mid + 2, close).trim();
            if (SAFE_HREF_RE.test(href)) {
              flush();
              const a = el('a', 'wb-md-link');
              appendInlineRuns(a, label);
              a.href = href;
              if (/^https?:\/\//i.test(href)) {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
              }
              parent.appendChild(a);
              i = close + 1;
              continue;
            }
          }
        }
      }
      buf += ch;
      i += 1;
    }
    flush();
  }

  function parseTableCells(line) {
    let s = String(line || '').trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    const out = [];
    let cur = '';
    for (let i = 0; i < s.length; i += 1) {
      if (s[i] === '\\' && s[i + 1] === '|') {
        cur += '|';
        i += 1;
      } else if (s[i] === '|') {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += s[i];
      }
    }
    out.push(cur.trim());
    return out;
  }

  function parseTableAlignments(sepLine) {
    if (!sepLine || !sepLine.includes('-')) return null;
    const cells = parseTableCells(sepLine);
    if (!cells.length) return null;
    const aligns = [];
    for (const c of cells) {
      if (!/^:?-{2,}:?$/.test(c)) return null;
      if (c.startsWith(':') && c.endsWith(':')) aligns.push('center');
      else if (c.endsWith(':')) aligns.push('right');
      else aligns.push('left');
    }
    return aligns;
  }

  function buildCodeBlock(lang, codeText) {
    const wrap = el('div', 'wb-md-code-wrap');
    const head = el('div', 'wb-md-code-head');
    head.appendChild(el('span', 'wb-md-code-lang', lang || 'code'));
    const actions = el('div', 'wb-md-code-actions');
    const pre = el('pre', 'wb-md-code-pre');
    pre.setAttribute('data-wrap', '1');
    const code = el('code', 'wb-md-code', codeText);
    pre.appendChild(code);

    let wrapOn = true;
    const btnWrap = el('button', 'wb-btn wb-md-mini-btn', tr('wrapLines'));
    btnWrap.type = 'button';
    btnWrap.setAttribute('data-active', '1');
    btnWrap.onclick = () => {
      wrapOn = !wrapOn;
      pre.setAttribute('data-wrap', wrapOn ? '1' : '0');
      btnWrap.setAttribute('data-active', wrapOn ? '1' : '0');
    };
    const btnCopy = el('button', 'wb-btn wb-md-mini-btn', tr('copyText'));
    btnCopy.type = 'button';
    btnCopy.onclick = () => void copyPlainText(codeText);

    actions.append(btnWrap, btnCopy);
    head.appendChild(actions);
    wrap.append(head, pre);
    return wrap;
  }

  function renderMarkdownBlocks(container, body, tocEntries) {
    const lines = String(body || '').split('\n');
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i += 1;
        continue;
      }

      const fenceMatch = trimmed.match(/^(```+|~~~+)\s*([A-Za-z0-9_+-]*)/);
      if (fenceMatch) {
        const fence = fenceMatch[1];
        const lang = fenceMatch[2] || '';
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith(fence)) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        container.appendChild(buildCodeBlock(lang, codeLines.join('\n')));
        continue;
      }

      const hMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const rawHead = hMatch[2].replace(/\s+#+\s*$/, '').trim();
        const hEl = el(`h${level}`, `wb-md-h wb-md-h${level}`);
        const hid = `wb-md-h-${tocEntries.length + 1}`;
        hEl.id = hid;
        appendInlineRuns(hEl, rawHead);
        container.appendChild(hEl);
        if (level <= 4) tocEntries.push({ level, id: hid, text: hEl.textContent || rawHead, target: hEl });
        i += 1;
        continue;
      }

      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        container.appendChild(el('hr', 'wb-md-hr'));
        i += 1;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        const alertMatch = quoteLines[0] && quoteLines[0].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (alertMatch && ALERT_TYPES.has(alertMatch[1].toUpperCase())) {
          const kind = alertMatch[1].toUpperCase();
          const box = el('aside', 'wb-md-alert');
          box.setAttribute('data-alert', kind.toLowerCase());
          box.appendChild(el('div', 'wb-md-alert-title', kind));
          const bodyLines = [];
          if (alertMatch[2]) bodyLines.push(alertMatch[2]);
          bodyLines.push(...quoteLines.slice(1));
          const alertBody = el('div', 'wb-md-alert-body');
          renderMarkdownBlocks(alertBody, bodyLines.join('\n'), []);
          box.appendChild(alertBody);
          container.appendChild(box);
        } else {
          const bq = el('blockquote', 'wb-md-quote');
          renderMarkdownBlocks(bq, quoteLines.join('\n'), []);
          container.appendChild(bq);
        }
        continue;
      }

      if (trimmed.includes('|') && i + 1 < lines.length) {
        const aligns = parseTableAlignments(lines[i + 1].trim());
        if (aligns) {
          const headers = parseTableCells(trimmed);
          const scroll = el('div', 'wb-md-table-scroll');
          const tbl = el('table', 'wb-md-table');
          const thead = el('thead');
          const thr = el('tr');
          headers.forEach((hTxt, ci) => {
            const th = el('th');
            if (aligns[ci]) th.style.textAlign = aligns[ci];
            appendInlineRuns(th, hTxt);
            thr.appendChild(th);
          });
          thead.appendChild(thr);
          tbl.appendChild(thead);
          const tbody = el('tbody');
          i += 2;
          while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim()) {
            const rowCells = parseTableCells(lines[i].trim());
            const trEl = el('tr');
            for (let ci = 0; ci < headers.length; ci += 1) {
              const td = el('td');
              if (aligns[ci]) td.style.textAlign = aligns[ci];
              appendInlineRuns(td, rowCells[ci] || '');
              trEl.appendChild(td);
            }
            tbody.appendChild(trEl);
            i += 1;
          }
          tbl.appendChild(tbody);
          scroll.appendChild(tbl);
          container.appendChild(scroll);
          continue;
        }
      }

      const ulMatch = line.match(/^(\s*)[-*+]\s+(.*)$/);
      const olMatch = line.match(/^(\s*)\d+[.)]\s+(.*)$/);
      if (ulMatch || olMatch) {
        const isOrdered = Boolean(olMatch);
        const listEl = el(isOrdered ? 'ol' : 'ul', 'wb-md-list');
        while (i < lines.length) {
          const cur = lines[i];
          const m = isOrdered ? cur.match(/^\s*\d+[.)]\s+(.*)$/) : cur.match(/^\s*[-*+]\s+(.*)$/);
          if (!m) break;
          const li = el('li', 'wb-md-li');
          const taskM = !isOrdered && m[1].match(/^\[([ xX])\]\s+(.*)$/);
          if (taskM) {
            li.className = 'wb-md-li wb-md-task';
            const checked = taskM[1].toLowerCase() === 'x';
            const pill = el('span', 'wb-md-checkbox', checked ? '✓' : '');
            pill.setAttribute('data-checked', checked ? '1' : '0');
            li.appendChild(pill);
            const span = el('span');
            appendInlineRuns(span, taskM[2]);
            li.appendChild(span);
          } else {
            appendInlineRuns(li, m[1]);
          }
          listEl.appendChild(li);
          i += 1;
        }
        container.appendChild(listEl);
        continue;
      }

      const paraLines = [];
      while (i < lines.length) {
        const cur = lines[i];
        const ct = cur.trim();
        if (!ct) break;
        if (
          /^(```+|~~~+|#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+|(?:-{3,}|\*{3,}|_{3,})$)/.test(ct) ||
          (ct.includes('|') && i + 1 < lines.length && parseTableAlignments(lines[i + 1].trim()))
        ) {
          break;
        }
        paraLines.push(ct);
        i += 1;
      }
      if (paraLines.length) {
        const p = el('p', 'wb-md-p');
        appendInlineRuns(p, paraLines.join(' '));
        container.appendChild(p);
      } else {
        i += 1;
      }
    }
  }

  function mountMarkdownStage({ rawText, state, toolsEl, stageEl, setMetaPills, loadMoreFn }) {
    toolsEl.replaceChildren();
    stageEl.replaceChildren();

    let mode = 'read';
    const srcText = String(rawText || '');
    const { fmEntries, body } = splitFrontmatter(srcText);

    const seg = el('div', 'wb-seg');
    const btnRead = el('button', 'wb-seg-btn', tr('viewPreview'));
    const btnSource = el('button', 'wb-seg-btn', tr('viewSource'));
    btnRead.type = btnSource.type = 'button';
    btnRead.setAttribute('data-active', '1');
    btnSource.setAttribute('data-active', '0');

    const shell = el('div', 'wb-md-shell');
    const scroll = el('div', 'wb-md-scroll');
    const canvas = el('div', 'wb-md-canvas');
    const sourcePane = el('pre', 'wb-source-pane');
    sourcePane.style.borderLeft = '0';
    sourcePane.setAttribute('data-wrap', '1');
    sourcePane.hidden = true;
    sourcePane.textContent = srcText;

    if (fmEntries.length > 0) {
      const details = el('details', 'wb-md-fm');
      const sum = el('summary', 'wb-md-fm-summary', `${tr('mdFrontmatter')} (${fmEntries.length})`);
      details.appendChild(sum);
      const grid = el('div', 'wb-md-fm-grid');
      for (const entry of fmEntries) {
        const row = el('div', 'wb-md-fm-row');
        row.append(el('span', 'wb-md-fm-k', entry.k), el('span', 'wb-md-fm-v', entry.v));
        grid.appendChild(row);
      }
      details.appendChild(grid);
      canvas.appendChild(details);
    }

    const article = el('article', 'wb-md-article');
    const tocEntries = [];
    renderMarkdownBlocks(article, body, tocEntries);
    if (!article.children.length && !fmEntries.length) {
      article.appendChild(el('div', 'wb-empty', tr('emptyData')));
    }
    canvas.appendChild(article);
    scroll.appendChild(canvas);
    shell.appendChild(scroll);

    if (tocEntries.length >= 2) {
      const tocAside = el('aside', 'wb-md-toc');
      const tocHead = el('div', 'wb-md-toc-head');
      tocHead.appendChild(el('span', 'wb-md-toc-title', tr('mdToc')));
      const tocToggle = el('button', 'wb-btn wb-md-mini-btn', '×');
      tocToggle.type = 'button';
      const tocList = el('nav', 'wb-md-toc-list');
      let collapsed = false;
      tocToggle.onclick = () => {
        collapsed = !collapsed;
        tocAside.setAttribute('data-collapsed', collapsed ? '1' : '0');
        tocList.hidden = collapsed;
        tocToggle.textContent = collapsed ? '+' : '×';
      };
      tocHead.appendChild(tocToggle);
      tocAside.appendChild(tocHead);

      for (const item of tocEntries) {
        const link = el('button', `wb-md-toc-item wb-md-toc-lv${item.level}`, item.text);
        link.type = 'button';
        link.onclick = () => {
          item.target.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
          for (const ch of tocList.children) ch.setAttribute('data-active', ch === link ? '1' : '0');
        };
        tocList.appendChild(link);
      }
      tocAside.appendChild(tocList);
      shell.appendChild(tocAside);
    }

    const setMode = (next) => {
      mode = next;
      const isRead = mode === 'read';
      shell.hidden = !isRead;
      sourcePane.hidden = isRead;
      btnRead.setAttribute('data-active', isRead ? '1' : '0');
      btnSource.setAttribute('data-active', isRead ? '0' : '1');
    };
    btnRead.onclick = () => setMode('read');
    btnSource.onclick = () => setMode('source');
    seg.append(btnRead, btnSource);

    const btnCopy = el('button', 'wb-btn', tr('copyText'));
    btnCopy.type = 'button';
    btnCopy.onclick = () => void copyPlainText(sourcePane.textContent || '');
    toolsEl.append(seg, btnCopy);

    if (state.truncated && state.nextOffset > 0 && typeof loadMoreFn === 'function') {
      const btnMore = el('button', 'wb-btn', tr('loadMore'));
      btnMore.type = 'button';
      btnMore.onclick = () => void loadMoreFn(btnMore);
      toolsEl.appendChild(btnMore);
    }

    const lineCount = srcText ? srcText.split(/\r\n|\r|\n/).length : 0;
    const pills = [`${lineCount} L`];
    if (tocEntries.length) pills.push(`${tocEntries.length} §`);
    if (state.meta?.size) pills.push(formatBytes(state.meta.size));
    setMetaPills(pills);

    stageEl.append(shell, sourcePane);
    return () => {
      toolsEl.replaceChildren();
    };
  }

  return { mountMarkdownStage, splitFrontmatter };
}
