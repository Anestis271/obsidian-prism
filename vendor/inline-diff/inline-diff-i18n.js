// Obsidian Prism -- Ch6 Inline Diff 11-Locale Dictionary (vendor/inline-diff/inline-diff-i18n.js)
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const SUPPORTED_LOCALES = Object.freeze([
    'zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR',
  ]);

  const KEYS = [
    'openSidebar', 'collapse', 'wrap', 'copy', 'copied', 'loading', 'binary', 'noPreview', 'sensitive',
    'snapshotNotice', 'longLineTag', 'stepBadge', 'newFileBadge', 'largeExpandBtn', 'expandAll',
    'expandAllPlain', 'cumulativeNotice', 'annotateLine', 'annotatePlaceholder', 'annotateAdd', 'annotateCancel',
  ];

  const RAW = {
    'zh-CN': '在侧栏打开完整对比|收起|软换行|复制代码|已复制|正在读取差异...|二进制文件暂不支持行内预览，请右键在侧栏打开。|当前步骤暂无行内差异，请右键在侧栏打开。|该文件受隐私安全规则保护，已跳过行内预览（可在侧栏查看）|未受 Git 追踪 · 预览当前文件内容|单行长改|本步|新建|⋯ 大文件仅节选关键片段 · 点击在右侧栏查看完整对比|展开全部（剩余 {n} 行）|展开全部|工作区累计改动 (+{a} -{d}) · 单步精确对比请点右上角在侧栏打开|添加行内批注（按住 Shift 可选多行）|输入修改要求（Enter 加入批注篮）...|加入批注篮|取消',
    'zh-TW': '在側欄開啟完整對比|收合|自動換行|複製程式碼|已複製|正在讀取差異...|二進位檔案暫不支援行內預覽，請在側欄開啟。|目前步驟暫無行內差異，請在側欄開啟。|該檔案受隱私安全規則保護，已略過行內預覽（可在側欄檢視）|未受 Git 追蹤 · 預覽目前檔案內容|單行長改|本步|新建|⋯ 大檔案僅節選關鍵片段 · 點擊在右側欄檢視完整對比|展開全部（剩餘 {n} 行）|展開全部|工作區累計改動 (+{a} -{d}) · 單步精確對比請點右上角在側欄開啟|新增行內批註（按住 Shift 可選多行）|輸入修改要求（Enter 加入批註籃）...|加入批註籃|取消',
    en: 'Open full diff in Sidebar|Collapse|Soft wrap|Copy code|Copied|Loading diff...|Binary file cannot be previewed inline. Open in Sidebar instead.|Inline diff is unavailable for this step. Open in Sidebar instead.|Protected by privacy rules; inline preview skipped (view in Sidebar).|Not tracked by Git · previewing current file|long line|This step|New file|⋯ Showing key hunks · Click to open full diff in Sidebar|Expand all ({n} more lines)|Expand all|Working-tree cumulative diff (+{a} -{d}) · click top-right for exact step diff|Add inline annotation (Shift-click for range)|Describe requested change (Enter to add)...|Add to basket|Cancel',
    ja: 'サイドバーで完全な差分を開く|閉じる|折り返し|コードをコピー|コピー済み|差分を読み込み中...|バイナリファイルはインライン表示できません。サイドバーから開いてください。|このステップには差分がありません。サイドバーから開いてください。|プライバシー保護ルールによりインライン表示をスキップしました|Git 未追跡 · 現在のファイルを表示中|長行|このステップ|新規|⋯ 一部のみ表示 · クリックしてサイドバーで全体を見る|すべて展開（残り {n} 行）|すべて展開|作業ツリーの累積差分 (+{a} -{d}) · 正確な差分は右上から開けます|行に注釈を追加（Shift クリックで範囲選択）|修正内容を入力（Enter で追加）...|注釈に追加|キャンセル',
    ko: '사이드바에서 전체 차이 열기|접기|자동 줄바꿈|코드 복사|복사됨|차이점 불러오는 중...|바이너리 파일은 인라인으로 미리 볼 수 없습니다. 사이드바에서 여세요.|이 단계에는 인라인 차이가 없습니다. 사이드바에서 여세요.|개인정보 보호 규칙으로 인라인 미리보기를 건너뛰었습니다|Git 추적 안 됨 · 현재 파일 미리보기|긴 줄|이 단계|새 파일|⋯ 주요 변경만 표시 · 사이드바에서 전체 보기|전체 펼치기 ({n}줄 더 있음)|전체 펼치기|작업 트리 누적 변경 (+{a} -{d}) · 우측 상단에서 단계별 차이 보기|인라인 주석 추가 (Shift 클릭으로 범위 선택)|수정 요청 입력 (Enter로 추가)...|주석에 추가|취소',
    es: 'Abrir diff completo en barra lateral|Contraer|Ajuste de linea|Copiar codigo|Copiado|Cargando diff...|Los archivos binarios no admiten vista previa en linea. Abre en la barra lateral.|Diff en linea no disponible para este paso. Abre en la barra lateral.|Protegido por reglas de privacidad; vista previa omitida.|No rastreado por Git · vista previa del archivo actual|linea larga|Este paso|Nuevo|⋯ Mostrando fragmentos clave · Clic para abrir completo|Expandir todo ({n} lineas mas)|Expandir todo|Diff acumulado (+{a} -{d}) · clic arriba a la derecha para ver este paso|Agregar anotacion (Shift+clic para rango)|Describe el cambio pedido (Enter para agregar)...|Agregar a bandeja|Cancelar',
    fr: 'Ouvrir le diff complet dans la barre laterale|Reduire|Retour a la ligne|Copier le code|Copie|Chargement du diff...|Apercu en ligne indisponible pour un fichier binaire. Ouvrir dans la barre laterale.|Diff en ligne indisponible pour cette etape. Ouvrir dans la barre laterale.|Protege par les regles de confidentialite ; apercu ignore.|Non suivi par Git · apercu du fichier actuel|ligne longue|Cette etape|Nouveau|⋯ Extraits cles affiches · Cliquer pour ouvrir le diff complet|Tout deplier ({n} lignes de plus)|Tout deplier|Diff cumule (+{a} -{d}) · cliquez en haut a droite pour cette etape|Ajouter une annotation (Maj+clic pour plage)|Decrivez la modification (Entree pour ajouter)...|Ajouter au panier|Annuler',
    de: 'Vollstaendigen Diff in Seitenleiste oeffnen|Einklappen|Zeilenumbruch|Code kopieren|Kopiert|Diff wird geladen...|Binaerdateien koennen nicht inline angezeigt werden. In Seitenleiste oeffnen.|Inline-Diff fuer diesen Schritt nicht verfuegbar. In Seitenleiste oeffnen.|Durch Datenschutzregeln geschuetzt; Inline-Vorschau uebersprungen.|Nicht von Git verfolgt · Vorschau der aktuellen Datei|lange Zeile|Dieser Schritt|Neu|⋯ Wichtige Bereiche angezeigt · Klicken fuer vollstaendigen Diff|Alle ausklappen ({n} weitere Zeilen)|Alle ausklappen|Kumulierter Diff (+{a} -{d}) · oben rechts fuer exakten Schritt-Diff|Inline-Anmerkung hinzufuegen (Shift-Klick fuer Bereich)|Aenderungswunsch eingeben (Enter zum Hinzufuegen)...|In Korb legen|Abbrechen',
    tr: 'Tam diffi kenar cubugunda ac|Daralt|Satir kaydir|Kodu kopyala|Kopyalandi|Diff yukleniyor...|Ikili dosya satir ici onizlenemez. Kenar cubugunda acin.|Bu adim icin satir ici diff yok. Kenar cubugunda acin.|Gizlilik kurallariyla korunuyor; satir ici onizleme atlandi.|Git tarafindan izlenmiyor · gecerli dosya onizleniyor|uzun satir|Bu adim|Yeni|⋯ Onemli bolumler gosteriliyor · Tam diff icin tiklayin|Tumunu genislet ({n} satir daha)|Tumunu genislet|Toplam diff (+{a} -{d}) · tam adim farki icin sag ustten acin|Satir ici not ekle (aralik icin Shift+tikla)|Degisiklik istegini yazin (eklemek icin Enter)...|Sepete ekle|Iptal',
    vi: 'Mo diff day du o thanh ben|Thu gon|Ngat dong mem|Sao chep ma|Da chep|Dang tai khac biet...|Tep nhi phan khong ho tro xem truc tiep. Hay mo o thanh ben.|Khong co diff truc tiep cho buoc nay. Hay mo o thanh ben.|Duoc bao ve boi quy tac rieng tu; da bo qua xem truc tiep.|Khong theo doi Git · xem truoc tep hien tai|dong dai|Buoc nay|Moi|⋯ Chi hien phan chinh · Nhan de xem day du o thanh ben|Mo rong tat ca (con {n} dong)|Mo rong tat ca|Diff tich luy (+{a} -{d}) · nhan goc phai tren de xem tung buoc|Them ghi chu dong (Shift+nhan chon nhieu dong)|Nhap yeu cau sua (Enter de them)...|Them vao gio|Huy',
    'pt-BR': 'Abrir diff completo na barra lateral|Recolher|Quebra de linha|Copiar codigo|Copiado|Carregando diff...|Arquivo binario sem previa em linha. Abra na barra lateral.|Diff em linha indisponivel nesta etapa. Abra na barra lateral.|Protegido por regras de privacidade; previa em linha ignorada.|Nao rastreado pelo Git · previa do arquivo atual|linha longa|Esta etapa|Novo|⋯ Exibindo trechos principais · Clique para ver completo|Expandir tudo (mais {n} linhas)|Expandir tudo|Diff acumulado (+{a} -{d}) · clique no canto superior direito para esta etapa|Adicionar anotacao (Shift+clique para intervalo)|Descreva o ajuste desejado (Enter para adicionar)...|Adicionar a cesta|Cancelar',
  };

  const DICT = {};
  for (const loc of SUPPORTED_LOCALES) {
    const parts = RAW[loc].split('|');
    const row = {};
    for (let i = 0; i < KEYS.length; i++) row[KEYS[i]] = parts[i];
    DICT[loc] = Object.freeze(row);
  }
  Object.freeze(DICT);

  function normalizeLang(raw, win) {
    let v = String(raw || '').trim();
    if (!v || v.toLowerCase() === 'auto') {
      const nav = win && 'navigator' in win ? win.navigator : (typeof navigator !== 'undefined' ? navigator : null);
      v = String(nav?.language || '').trim();
    }
    const s = v.toLowerCase().replace(/_/g, '-');
    if (!s || s === 'auto') return 'en';
    if (s === 'yue' || s.startsWith('yue-') || s === 'zh-yue' || s.includes('cantonese')) return 'zh-CN';
    if (/^zh-(tw|hant|hk|mo)|^(tw|hant)$/.test(s)) return 'zh-TW';
    if (/^zh/.test(s)) return 'zh-CN';
    if (/^(ja|jp)|^japanese$/.test(s)) return 'ja';
    if (/^(ko|kr)|^korean$/.test(s)) return 'ko';
    if (/^es|^spanish$/.test(s)) return 'es';
    if (/^fr|^french$/.test(s)) return 'fr';
    if (/^de|^german$/.test(s)) return 'de';
    if (/^tr|^(turkish|türkçe|turkce)$/.test(s)) return 'tr';
    if (/^vi|^vietnamese$/.test(s)) return 'vi';
    if (/^pt|^portuguese$/.test(s)) return 'pt-BR';
    return 'en';
  }

  function resolveLang(doc, win, cfg) {
    const c = String(cfg?.language || cfg?.lang || '').trim();
    if (c && c.toLowerCase() !== 'auto') return normalizeLang(c, win);
    const attr = String(doc?.documentElement?.getAttribute?.('data-ag-cs-lang') || '').trim();
    if (attr && attr.toLowerCase() !== 'auto') return normalizeLang(attr, win);
    return normalizeLang(doc?.documentElement?.lang || '', win);
  }

  function t(lang, key, vars) {
    const loc = DICT[lang] ? lang : normalizeLang(lang);
    const tbl = DICT[loc] || DICT.en;
    let out = typeof tbl[key] === 'string' ? tbl[key] : (typeof DICT.en[key] === 'string' ? DICT.en[key] : String(key));
    if (vars && typeof vars === 'object') {
      for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(String(vars[k]));
    }
    return out;
  }

  const api = { SUPPORTED_LOCALES, DICT, normalizeLang, resolveLang, t };
  G.__agPrismInlineDiffI18n = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismInlineDiffI18n = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
