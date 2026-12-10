// Channel 6 Inline Diff Client (vendor/inline-diff/inline-diff-client.js)
(function(root){
'use strict';
const G=root||(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:null);
if(!G)return;

const INLINE_DIFF_STYLE_ID = 'ag-prism-inline-diff-css';
const PORTAL_ID='ag-prism-overlay-portal',MAX_PENDING=32,TIMEOUT_MS=5500,CACHE_MAX=32,CACHE_TTL=15000,NEG_TTL=8000,MAX_BYTES=196608,MAX_LINE_CHARS=240,MAX_CLIENT_LINES=1200,PREVIEW_LIMIT=120;
const DET_ERR_RE=/^(?:not_found|blocked|outside_git_repo|invalid_uri|not_a_file|binary)/i;

const INLINE_DIFF_CSS=G.__agPrismInlineDiffCss||(typeof module==='object'&&typeof require==='function'?require('./inline-diff-styles.js').INLINE_DIFF_CSS:'');
const _C='.ag-cs-inline-diff-';

const NO_TR_ATTRS=[['translate','no'],['data-no-translate','true'],['data-ag-localization-skip','true'],['data-agy-no-translate','true'],['data-antigravity-zh-skip','1'],['data-ag-no-i18n',''],['data-agi18n-ignore','true']];
const S_CNT='[data-testid="diff-line-count"]',S_CHG='[data-testid="changed-files-card"]',P='ag-cs-inline-diff-';
const ga=(e,k)=>e?.getAttribute?.(k),sa=(e,k,v)=>e?.setAttribute?.(k,String(v)),ra=(e,k)=>e?.removeAttribute?.(k);
const qs=(e,s)=>e?.querySelector?.(s)||null,qa=(e,s)=>e?.querySelectorAll?.(s)||[],cl=(e,s)=>e?.closest?.(s)||null;
const isStr=(v)=>typeof v==='string',isFn=(v)=>typeof v==='function',isObj=(v)=>Boolean(v&&typeof v==='object'),stopEv=(e)=>{e?.preventDefault?.();e?.stopPropagation?.();};
const tagU=(e)=>String(e?.tagName||'').toUpperCase(),isEl=(n)=>Boolean(n&&(n.nodeType===1||(n.nodeType===undefined&&isStr(n.tagName))));
const trunc=(s)=>{const v=String(s??'');return v.length>MAX_LINE_CHARS?v.slice(0,MAX_LINE_CHARS-1)+'…':v;};

function markNoTrOwned(el){if(isFn(el?.setAttribute)){for(let i=0;i<NO_TR_ATTRS.length;i++)sa(el,NO_TR_ATTRS[i][0],NO_TR_ATTRS[i][1]);sa(el,'data-ag-owned','1');}return el;}
const _createDiffParser=G.__agPrismInlineDiffRenderer||(typeof module==='object'&&typeof require==='function'?require('./inline-diff-renderer.js'):null);
const _dp=_createDiffParser(isStr,isFn,isObj,ga,trunc,MAX_BYTES,MAX_CLIENT_LINES),parseUnifiedDiffLines=_dp[0],buildPairDiffLines=_dp[1],extractInlineDiffPayload=_dp[2];

const _DL=['zh-CN','zh-TW','en','ja','ko','es','fr','de','tr','vi','pt-BR'],_mkD=(s)=>{const a=s.split('|');return Object.fromEntries(_DL.map((l,i)=>[l,a[i]]));};
const DIFF_FALLBACK={
inlineDiffOpenSidebar:_mkD('在侧栏打开完整对比|在側欄開啟完整對比|Open full diff in Sidebar|サイドバーで完全な差分を開く|사이드바에서 전체 차이 열기|Abrir diff completo en la barra lateral|Ouvrir le diff complet dans la barre latérale|Vollständigen Diff in Seitenleiste öffnen|Tam diff’i kenar çubuğunda aç|Mở diff đủ ở thanh bên|Abrir diff completo na barra lateral'),
inlineDiffCollapse:_mkD('收起|收合|Collapse|閉じる|접기|Contraer|Réduire|Einklappen|Daralt|Thu gọn|Recolher'),
inlineDiffLoading:_mkD('正在读取差异...|正在讀取差異...|Loading diff...|差分を読み込み中...|차이점 불러오는 중...|Cargando diff...|Chargement du diff...|Diff wird geladen...|Diff yükleniyor...|Đang tải diff...|Carregando diff...'),
inlineDiffBinary:_mkD('二进制文件暂不支持行内预览，请右键在侧栏打开。|二進位檔案暫不支援行內預覽，請右鍵在側欄開啟。|Binary file cannot be previewed inline. Right-click to open in Sidebar.|バイナリファイルはインライン表示できません。右クリックでサイドバーから開けます。|바이너리 파일은 인라인으로 미리 볼 수 없습니다. 우클릭하여 사이드바에서 여세요.|Los archivos binarios no tienen vista previa en línea. Haz clic derecho para abrir en la barra lateral.|Les fichiers binaires ne peuvent pas être prévisualisés en ligne. Clic droit pour ouvrir dans la barre latérale.|Binärdateien können nicht inline angezeigt werden. Rechtsklick zum Öffnen in der Seitenleiste.|İkili dosya satır içi önizlenemez. Kenar çubuğunda açmak için sağ tıklayın.|File binary không xem trước nội tuyến. Chuột phải để mở ở thanh bên.|Arquivo binário sem prévia inline. Clique com o botão direito para abrir na barra lateral.'),
inlineDiffNoPreview:_mkD('当前步骤暂无行内差异，请右键在侧栏打开。|目前步驟暫無行內差異，請右鍵在側欄開啟。|Inline diff is unavailable for this step. Right-click to open in Sidebar.|このステップには差分テキストがありません。右クリックでサイドバーから開けます。|이 단계에는 인라인 차이가 없습니다. 우클릭하여 사이드바에서 여세요.|El diff en línea no está disponible para este paso. Haz clic derecho para abrir en la barra lateral.|Le diff en ligne est indisponible pour cette étape. Clic droit pour ouvrir dans la barre latérale.|Inline-Diff ist für diesen Schritt nicht verfügbar. Rechtsklick zum Öffnen in der Seitenleiste.|Bu adım için satır içi diff kullanılamıyor. Kenar çubuğunda açmak için sağ tıklayın.|Bước này chưa có diff nội tuyến. Chuột phải để mở ở thanh bên.|Diff inline indisponível para esta etapa. Clique com o botão direito para abrir na barra lateral.'),
inlineDiffSensitive:_mkD('该文件受隐私安全规则保护，已跳过行内预览（可右键在侧栏查看）|該檔案受隱私安全規則保護，已略過行內預覽（可右鍵在側欄檢視）|Protected by privacy rules; inline preview skipped (right-click to view in Sidebar).|プライバシー保護ルールによりインライン表示をスキップしました（右クリックでサイドバー表示）|개인정보 보호 규칙으로 인라인 미리보기를 건너뛰었습니다(우클릭하여 사이드바에서 보기).|Protegido por reglas de privacidad; vista previa en línea omitida (clic derecho para ver en la barra lateral).|Protégé par les règles de confidentialité ; aperçu en ligne ignoré (clic droit pour voir dans la barre latérale).|Durch Datenschutzregeln geschützt; Inline-Vorschau übersprungen (Rechtsklick für Seitenleiste).|Gizlilik kurallarıyla korunuyor; satır içi önizleme atlandı (kenar çubuğunda açmak için sağ tıklayın).|Được bảo vệ bởi quy tắc riêng tư; bỏ qua xem trước (chuột phải mở ở thanh bên).|Protegido por regras de privacidade; prévia inline ignorada (clique direito para abrir na barra lateral).'),
inlineDiffSnapshotNotice:_mkD('未受 Git 追踪 · 预览当前文件内容（右键可在侧栏打开完整对比）|未受 Git 追蹤 · 預覽目前檔案內容（右鍵可在側欄開啟完整對比）|Not tracked by Git · previewing current file (right-click to open full diff in Sidebar)|Git 未追跡 · 現在のファイルを表示中（右クリックでサイドバーで完全な差分を開く）|Git 추적 안 됨 · 현재 파일 미리보기(우클릭하여 사이드바에서 전체 차이 열기)|No rastreado por Git · vista previa del archivo actual (clic derecho para abrir diff completo)|Non suivi par Git · aperçu du fichier actuel (clic droit pour ouvrir le diff complet)|Nicht von Git verfolgt · Vorschau der aktuellen Datei (Rechtsklick für vollständigen Diff)|Git tarafından izlenmiyor · geçerli dosya önizleniyor (tam diff’i kenar çubuğunda açmak için sağ tıklayın)|Chưa theo dõi Git · xem tệp hiện tại (chuột phải mở diff đủ ở thanh bên)|Não rastreado pelo Git · visualizando arquivo atual (clique direito para abrir diff completo)'),
inlineDiffLongLinesTag:_mkD('单行长改|單行長改|long line|長行|긴 줄|línea larga|ligne longue|lange Zeile|uzun satır|dòng dài|linha longa'),
inlineDiffStepBadge:{'zh-CN':'本步','zh-TW':'本步',en:'This step',ja:'このステップ',ko:'이 단계',es:'Este paso',fr:'Cette étape',de:'Dieser Schritt',tr:'Bu adım',vi:'Bước này','pt-BR':'Esta etapa'},
inlineDiffMenuExpand:_mkD('展开行内对比|展開行內對比|Expand inline diff|インライン差分を展開|인라인 차이 펼치기|Expandir diff en línea|Déplier le diff en ligne|Inline-Diff ausklappen|Satır içi diff’i genişlet|Mở diff nội tuyến|Expandir diff inline'),
inlineDiffMenuCollapse:_mkD('收起行内对比|收合行內對比|Collapse inline diff|インライン差分を閉じる|인라인 차이 접기|Contraer diff en línea|Replier le diff en ligne|Inline-Diff einklappen|Satır içi diff’i daralt|Thu gọn diff nội tuyến|Recolher diff inline'),
inlineDiffMenuCopyPath:_mkD('复制文件路径|複製檔案路徑|Copy file path|ファイルパスをコピー|파일 경로 복사|Copiar ruta del archivo|Copier le chemin du fichier|Dateipfad kopieren|Dosya yolunu kopyala|Chép đường dẫn tệp|Copiar caminho do arquivo'),
inlineDiffLargeExpandBtn:_mkD('⋯ 大文件仅节选关键片段 · 点击在右侧栏查看完整对比|⋯ 大檔案僅節選關鍵片段 · 點擊在右側欄檢視完整對比|⋯ Showing key hunks · Click to open full diff in Sidebar|⋯ 大きなファイルのため一部のみ表示 · クリックしてサイドバーで全体を見る|⋯ 대용량 파일 주요 변경만 표시 · 클릭하여 사이드바에서 전체 보기|⋯ Mostrando fragmentos clave · Haz clic para abrir el diff completo|⋯ Extraits clés affichés · Cliquer pour ouvrir le diff complet|⋯ Wichtige Bereiche angezeigt · Klicken für vollständigen Diff|⋯ Önemli bölümler gösteriliyor · Tam diff’i kenar çubuğunda açmak için tıklayın|⋯ Hiện các đoạn chính · Nhấp mở diff đủ ở thanh bên|⋯ Exibindo trechos principais · Clique para abrir diff completo na barra lateral'),
inlineDiffExpandAll:_mkD('展开全部（剩余 {n} 行）|展開全部（剩餘 {n} 行）|Expand all ({n} more lines)|すべて展開（残り {n} 行）|전체 펼치기 ({n}줄 더 있음)|Expandir todo ({n} líneas más)|Tout déplier ({n} lignes de plus)|Alle ausklappen ({n} weitere Zeilen)|Tümünü genişlet ({n} satır daha)|Mở tất cả (còn {n} dòng)|Expandir tudo (mais {n} linhas)'),
inlineDiffExpandAllPlain:_mkD('展开全部|展開全部|Expand all|すべて展開|전체 펼치기|Expandir todo|Tout déplier|Alle ausklappen|Tümünü genişlet|Mở tất cả|Expandir tudo'),
inlineDiffCumulativeNotice:_mkD('工作区累计改动 (+{a} -{d}) · 单步精确对比请点右上角在侧栏打开|工作區累計改動 (+{a} -{d}) · 單步精確對比請點右上角在側欄開啟|Working-tree cumulative diff (+{a} -{d}) · click top-right to view exact step diff in Sidebar|作業ツリーの累積差分 (+{a} -{d}) · 単一ステップの正確な差分は右上からサイドバーで開けます|작업 트리 누적 변경 (+{a} -{d}) · 단계별 정확한 차이는 우측 상단에서 사이드바로 여세요|Diff acumulado del árbol (+{a} -{d}) · haz clic arriba a la derecha para ver el paso exacto|Diff cumulé de l’espace (+{a} -{d}) · cliquez en haut à droite pour le diff exact|Kumulierter Arbeitsbaum-Diff (+{a} -{d}) · oben rechts für exakten Schritt-Diff öffnen|Çalışma ağacı toplam diff’i (+{a} -{d}) · tam adım farkı için sağ üstten kenar çubuğunda açın|Diff gộp toàn nhánh (+{a} -{d}) · nhấp góc phải trên để xem đúng bước ở thanh bên|Diff acumulado (+{a} -{d}) · clique no canto superior direito para ver a etapa exata na barra lateral'),
};

const SVG_P={external:['M15 3h6v6','M10 14L21 3','M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],close:['M18 6L6 18','M6 6l12 12'],chevDown:['M6 9l6 6 6-6']};

function createInlineDiffClient(options={}){
const doc=options.doc||options.document||(typeof document!=='undefined'?document:null);
const win=options.win||options.window||(typeof window!=='undefined'?window:G);
let cfg=isObj(options.config)?{...options.config}:{};
const extGetCfg=isFn(options.getConfig)?options.getConfig:null,getCfg=()=>{const e=extGetCfg?extGetCfg():null;return isObj(e)?{...cfg,...e}:cfg;};
const baseGetLang=isFn(options.getLang)?options.getLang:null,baseT=isFn(options.t)?options.t:null,baseMut=isFn(options.runGuardedMut)?options.runGuardedMut:null,baseSetA=isFn(options.setAttrIfChanged)?options.setAttrIfChanged:null;
let hookGetLang=baseGetLang,hookT=baseT,hookMut=baseMut,hookSetA=baseSetA;

const normLang=(raw)=>{
let v=String(raw||'').trim();if(!v||v.toLowerCase()==='auto')v=String(((win&&'navigator'in win?win.navigator:typeof navigator!=='undefined'?navigator:null)?.language)||'').trim();
const s=v.toLowerCase().replace(/_/g,'-');if(!s||s==='auto')return'en';
if(s==='yue'||s.startsWith('yue-')||s==='zh-yue'||s.includes('cantonese'))return'zh-CN';
if(/^zh-(tw|hant|hk|mo)|^(tw|hant)$/.test(s))return'zh-TW';
if(/^zh/.test(s))return'zh-CN';
if(/^(ja|jp)|^japanese$/.test(s))return'ja';
if(/^(ko|kr)|^korean$/.test(s))return'ko';
if(/^es|^spanish$/.test(s))return'es';
if(/^fr|^french$/.test(s))return'fr';
if(/^de|^german$/.test(s))return'de';
if(/^tr|^(turkish|türkçe|turkce)$/.test(s))return'tr';
if(/^vi|^(vietnamese|tiếng việt|tieng viet)$/.test(s))return'vi';
if(/^pt|^(portuguese|português|portugues)$/.test(s))return'pt-BR';
return'en';
};
const getLang=()=>{if(isFn(hookGetLang)){try{const v=String(hookGetLang()||'').trim();if(v&&v!=='auto')return normLang(v);}catch{}}const c=String(cfg.language||cfg.lang||'').trim();return c&&c!=='auto'?normLang(c):normLang(String(ga(doc?.documentElement,'data-ag-cs-lang')||'').trim());};
const mut=(fn)=>(isFn(hookMut)?hookMut(fn):fn());
const setA=(el,n,v)=>(isFn(hookSetA)?hookSetA(el,n,v):(el&&ga(el,n)!==v&&sa(el,n,v)));
const extDead=isFn(options.isDestroyed)?options.isDestroyed:()=>false;let dead=false;const isDead=()=>dead||extDead();

const pending=new Map(),cache=new Map(),inflight=new Map(),animTimers=new Set(),focusRafs=new Set();
let hoverTmr=0,syncTmr=0,reqSeq=1,allowNative=false,ctxMenu=null,styleEl=null,selfApi=null;
const stats={inlineDiffToggleCount:0};
const mk=(t,c,x,...ks)=>{const e=doc.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;for(const k of ks)if(k)e.appendChild(k);return e;};
const byId=(id)=>(isFn(doc?.getElementById)?doc.getElementById(id):null);

function getUiText(key,fb){
if(isFn(hookT)){try{const v=hookT(key);if(isStr(v)&&v&&v!==key)return v;}catch{}}
const lg=getLang();try{const ui=(win?.__agCsLocales||G.__agCsLocales)?.getUiStrings?.(lg);if(ui&&isStr(ui[key])&&ui[key])return ui[key];}catch{}
const row=DIFF_FALLBACK[key];return(row&&(row[lg]||row.en))||fb||key;
}
function mkSvg(kind,sz=14){
const NS='http://www.w3.org/2000/svg';if(!isFn(doc?.createElementNS)){const sp=doc.createElement('span');sa(sp,'aria-hidden','true');return sp;}
const svg=doc.createElementNS(NS,'svg');
for(const[k,v]of[['width',sz],['height',sz],['viewBox','0 0 24 24'],['fill','none'],['stroke','currentColor'],['stroke-width','1.6'],['stroke-linecap','round'],['stroke-linejoin','round'],['aria-hidden','true']])sa(svg,k,v);
if(SVG_P[kind])for(const d of SVG_P[kind]){const n=doc.createElementNS(NS,'path');sa(n,'d',d);svg.appendChild(n);}
else if(kind==='moreDots')for(const cx of['6','12','18']){const n=doc.createElementNS(NS,'circle');for(const[k,v]of[['cx',cx],['cy','12'],['r','1.2'],['fill','currentColor'],['stroke','none']])sa(n,k,v);svg.appendChild(n);}
return svg;
}
function ensureStyle(){
if(isDead()||!isFn(doc?.createElement))return null;
if(styleEl&&styleEl.isConnected!==false&&(!isFn(doc.getElementById)||doc.getElementById(INLINE_DIFF_STYLE_ID)===styleEl))return styleEl;
const ex=byId(INLINE_DIFF_STYLE_ID);if(ex){if(ex.textContent!==INLINE_DIFF_CSS)mut(()=>{ex.textContent=INLINE_DIFF_CSS;});markNoTrOwned(ex);return(styleEl=ex);}
const tgt=doc.head||doc.documentElement||doc.body;if(!isFn(tgt?.appendChild))return null;
let cr=null;mut(()=>{cr=doc.createElement('style');cr.id=INLINE_DIFF_STYLE_ID;markNoTrOwned(cr);cr.textContent=INLINE_DIFF_CSS;tgt.appendChild(cr);});return(styleEl=cr);
}
function ensurePortal(){
if(!doc?.body)return null;
let p=byId(PORTAL_ID)||qs(doc.body,'#'+PORTAL_ID);
if(!p&&isFn(doc.createElement)){p=markNoTrOwned(doc.createElement('div'));p.id=PORTAL_ID;sa(p,'id',PORTAL_ID);if(p.style)p.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9990;contain:layout style';doc.body.appendChild(p);}
return p||doc.body;
}
function onResolve(id,resp){const e=pending.get(id);if(!e)return;pending.delete(id);if(e.timer)clearTimeout(e.timer);try{e.resolve(resp||null);}catch{}}
if(win){try{win.__agPrismInlineDiffResolve=onResolve;}catch{}}

function findHostRow(badgeEl){
if(!badgeEl)return null;
const exp=cl(badgeEl,'[data-testid="tool-call-row"], [data-ag-tool-row="1"]');if(exp)return exp;
let cur=badgeEl,spanHost=null;const cands=[];
for(let i=0;i<16&&cur?.parentElement;i++,cur=cur.parentElement){
const p=cur.parentElement;if(p===doc?.documentElement||cur===doc?.body||cur===doc?.documentElement)break;
const tid=ga(cur,'data-testid')||'';if(tid==='conversation-view'||tid==='autoscroll-viewport'||qa(cur,S_CNT).length>1||(cur.classList?.contains?.('flex-col')&&(cur.children?.length||0)>1))break;
const pt=tagU(p);if(pt==='SPAN'||pt==='BUTTON'||pt==='A')continue;
let disp='',dir='';try{const cs=win?.getComputedStyle?.(p);if(cs){disp=String(cs.display||cs.getPropertyValue?.('display')||'').toLowerCase();dir=String(cs.flexDirection||cs.getPropertyValue?.('flex-direction')||'').toLowerCase();}}catch{}
if(!(disp?(disp==='flex'&&dir==='column')||disp==='block'||disp==='grid':Boolean(p.classList?.contains?.('flex-col'))))continue;
if(tagU(cur)==='SPAN'){if(!spanHost)spanHost=cur;continue;}
cands.push(cur);
}
if(cands.length){
let best=cands[cands.length-1],bw=-1;
for(let i=0;i<cands.length;i++){const c=cands[i],w=Math.round(Number(c.getBoundingClientRect?.()?.width)||0);if(w>bw||(w===bw&&(Boolean(c.classList?.contains?.('w-full'))||i>0))){bw=w;best=c;}}
return bw===0?cands.find((c)=>c.classList?.contains?.('w-full'))||best:best;
}
return spanHost||cl(badgeEl,'button, [role="button"]')||badgeEl.parentElement||null;
}

function requestDaemon(uri,hints,expand=false){
if(isDead()||!uri||!isFn(win?.__agPrismInlineDiffCall))return null;
const isCr=Boolean(hints?.isCreated),expFlag=Boolean(expand),key=`${uri}|${Number(hints?.additions)||0}:${Number(hints?.deletions)||0}|${isCr?1:0}|${expFlag?1:0}`,hit=cache.get(key);
if(hit){if(Date.now()-hit.at<=(hit.ttl||CACHE_TTL))return{reqId:reqSeq++,cached:hit.resp,promise:Promise.resolve(hit.resp)};cache.delete(key);}
const ex=inflight.get(key);if(ex)return{reqId:reqSeq++,promise:ex};
try{win.__agPrismInlineDiffResolve=onResolve;}catch{}
while(pending.size>=MAX_PENDING){const ok=pending.keys().next().value,o=pending.get(ok);pending.delete(ok);if(o?.timer)clearTimeout(o.timer);try{o?.resolve?.({ok:false,error:'evicted'});}catch{}}
const reqId=reqSeq++,ch=hints&&(hints.additions>0||hints.deletions>0||isCr)?{additions:Math.max(0,Math.trunc(Number(hints.additions)||0)),deletions:Math.max(0,Math.trunc(Number(hints.deletions)||0)),...(isCr?{isCreated:true}:{})}:undefined;
const promise=new Promise((resolve)=>{
const timer=setTimeout(()=>{if(!pending.delete(reqId))return;inflight.delete(key);resolve({ok:false,error:'timeout'});},TIMEOUT_MS);
pending.set(reqId,{resolve:(resp)=>{inflight.delete(key);if(isObj(resp)){const neg=(!resp.ok&&DET_ERR_RE.test(String(resp.error||resp.reason||'')))||(resp.ok&&resp.mode==='binary');if(resp.ok||neg){while(cache.size>=CACHE_MAX){const ok=cache.keys().next().value;if(ok===undefined)break;cache.delete(ok);}cache.set(key,{at:Date.now(),ttl:neg?NEG_TTL:CACHE_TTL,resp});}}resolve(resp);},timer});
const reqObj={id:reqId,action:'readInlineDiff',uri};if(ch)reqObj.hints=ch;if(expFlag)reqObj.expand=true;
try{win.__agPrismInlineDiffCall(JSON.stringify(reqObj));}
catch{const r=pending.get(reqId);if(r){pending.delete(reqId);if(r.timer)clearTimeout(r.timer);}inflight.delete(key);resolve({ok:false,error:'rpc-error'});}
});
if(inflight.size<16)inflight.set(key,promise);return{reqId,promise};
}

function createFloatActs(onOpenSb,onCollapse){
const mkB=(act,ic,lbl,fn)=>{const b=mk('button',P+'act-btn',null,mkSvg(ic,12));b.type='button';sa(b,'data-ag-diff-act',act);sa(b,'title',lbl);sa(b,'aria-label',lbl);b.addEventListener('click',(ev)=>{stopEv(ev);fn();});return b;};
return mk('div',P+'float-acts',null,mkB('sidebar','external',getUiText('inlineDiffOpenSidebar'),onOpenSb),mkB('collapse','close',getUiText('inlineDiffCollapse'),onCollapse));
}
function syncTop(topEl,actsEl,txt){
if(!doc||!topEl)return;
const old=qs(topEl,_C+'note');if(old)old.remove();
if(txt){topEl.className=P+'top';const nt=mk('div',P+'note',txt);if(actsEl&&actsEl.parentNode===topEl&&isFn(topEl.insertBefore))topEl.insertBefore(nt,actsEl);else topEl.appendChild(nt);}
else topEl.className=P+'top is-compact';
}
function pickFocusHunk(rows,mode,stObj,stepSt){
if(mode!=='git-diff')return-1;
const hm=new Map();for(let i=0;i<rows.length;i++){const r=rows[i];if(r.kind==='hunk')continue;let s=hm.get(r.hi);if(!s){s={idx:r.hi,a:0,d:0};hm.set(r.hi,s);}if(r.kind==='add')s.a++;else if(r.kind==='del')s.d++;}
const sf=stObj?.focusHunk;if(Number.isInteger(sf)&&sf>=0&&hm.has(sf))return sf;
if(!stObj?.cumulativeDiff||hm.size<2||!stepSt)return-1;
const hA=Math.max(0,Number(stepSt.additions)||0),hD=Math.max(0,Number(stepSt.deletions)||0);if(!hA&&!hD)return-1;
let bI=-1,bS=-Infinity;
for(const h of hm.values()){let sc=(hD>0?(h.d>0?10000:0)+(hA>0&&h.a>0&&h.d>0?5000:0):(hA>0&&h.a>0&&h.d===0?4000:0))+(h.a===hA&&h.d===hD?2000:0)-Math.abs(h.a-hA)*4-Math.abs(h.d-hD)*6-h.idx*.5;if(sc>bS){bS=sc;bI=h.idx;}}
return bI;
}
function scrollFocus(bodyEl,an){
if(!bodyEl||!an||isDead())return;
let top=0;
if(typeof an.offsetTop==='number'&&an.offsetTop>0){const bo=typeof bodyEl.offsetTop==='number'?bodyEl.offsetTop:0;top=an.offsetParent===bodyEl?an.offsetTop:Math.max(0,an.offsetTop-bo);}
else if(isFn(an.getBoundingClientRect)&&isFn(bodyEl.getBoundingClientRect)){const ar=an.getBoundingClientRect(),br=bodyEl.getBoundingClientRect();if(ar&&br&&Number.isFinite(ar.top)&&Number.isFinite(br.top))top=Math.max(0,(Number(bodyEl.scrollTop)||0)+ar.top-br.top);}
const tgt=Math.max(0,Math.round(top-10));
if(isFn(bodyEl.scrollTo)){try{bodyEl.scrollTo({top:tgt,behavior:shouldAnim()?'smooth':'auto'});}catch{bodyEl.scrollTop=tgt;}}else bodyEl.scrollTop=tgt;
}

function renderBody(bodyEl,lines,stateKind,metaMode,totalStats,opts=null){
if(!doc||!bodyEl)return{focusAnchor:null};
while(bodyEl.firstChild)bodyEl.removeChild(bodyEl.firstChild);
const topEl=opts?.topBar||null,actsEl=opts?.floatActs||null;
if(Array.isArray(lines)&&lines.length>0){
let notice='';
if(metaMode==='snapshot')notice=getUiText('inlineDiffSnapshotNotice');
else if(metaMode==='git-diff'&&totalStats?.cumulativeDiff===true)notice=getUiText('inlineDiffCumulativeNotice').replace('{a}',String(Number(totalStats.additions)||0)).replace('{d}',String(Number(totalStats.deletions)||0));
syncTop(topEl,actsEl,notice);
const allRows=[];let seen=false,gap=false,gapTitle='',hi=0;
for(let i=0;i<Math.min(lines.length,MAX_CLIENT_LINES);i++){
const r=lines[i];if(!isObj(r))continue;
const kind=r.kind==='add'||r.kind==='del'||r.kind==='hunk'?r.kind:'ctx';
if(kind==='hunk'){if(seen){gap=true;gapTitle=String(r.text||'');}continue;}
if(gap){gap=false;hi++;allRows.push({kind:'hunk',ln:'',sign:'',text:gapTitle,nextHi:hi});gapTitle='';}
seen=true;allRows.push({kind,ln:String(r.ln??''),sign:String(r.sign??(kind==='add'?'+':kind==='del'?'-':' ')),text:trunc(r.text??''),hi});
}
const expanded=Boolean(opts?.expanded),onExpandAll=opts?.onExpandAll,onOpenSb=opts?.onOpenSb,rows=allRows.length>(expanded?MAX_CLIENT_LINES:PREVIEW_LIMIT)?allRows.slice(0,expanded?MAX_CLIENT_LINES:PREVIEW_LIMIT):allRows,llbl=getUiText('inlineDiffLongLinesTag','long line');
const fh=pickFocusHunk(rows,metaMode,totalStats,opts?.stepStats),stLbl=fh>=0?getUiText('inlineDiffStepBadge','This step'):'';
const mkTag=()=>{const t=mk('span',P+'step-tag',stLbl);sa(t,'data-ag-diff-focus-badge','1');return t;};
let f0=-1,f1=-1,focusAnchor=null;
if(fh>=0){
for(let i=0;i<rows.length;i++)if(rows[i].kind!=='hunk'&&rows[i].hi===fh){if(f0<0)f0=i;f1=i;}
if(fh===0&&f0>=0){const sep=mk('div',P+'focus-sep',null,mk('span',P+'ln',''),mkTag());sa(sep,'data-ag-diff-focus','1');bodyEl.appendChild(sep);focusAnchor=sep;}
}
for(let i=0;i<rows.length;i++){
const r=rows[i];
if(r.kind==='hunk'){
const fs=fh>0&&r.nextHi===fh,hm=r.text&&/^@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@\s*(.*)$/.exec(r.text),hlbl=hm?('L'+hm[1]+(hm[2]?'  '+hm[2].slice(0,48):'')):'',hl=mk('div',P+(fs?'line is-hunk is-focus-sep':'line is-hunk'),null,mk('span',P+'ln',''),fs?mkTag():null,hlbl?mk('span',P+'hdr-txt',hlbl):null);
if(r.text)sa(hl,'title',r.text);if(fs){sa(hl,'data-ag-diff-focus','1');focusAnchor=hl;}
bodyEl.appendChild(hl);continue;
}
const chg=r.kind==='add'||r.kind==='del',pSame=chg&&i>0&&rows[i-1].kind===r.kind,nSame=chg&&i+1<rows.length&&rows[i+1].kind===r.kind;
const gc=chg&&(pSame||nSame)?(!pSame?' is-grp-start':!nSame?' is-grp-end':' is-grp-mid'):'',isF=fh>=0&&r.hi===fh;
const fc=isF?` is-focus${i===f0?' is-focus-start':''}${i===f1?' is-focus-end':''}`:'';
const rn=mk('div',`${P}line is-${r.kind}${gc}${fc}`,null,mk('span',P+'ln',r.ln),mk('span',pSame?P+'sign is-cont':P+'sign',pSame?'┆':r.sign),mk('span',P+'code',r.text),r.text.endsWith('…')?mk('span',P+'wrap-tag',llbl):null);
if(isF){sa(rn,'data-ag-diff-focus','1');if(!focusAnchor&&i===f0)focusAnchor=rn;}
bodyEl.appendChild(rn);
}
const mkMore=(act,lbl,fn)=>{const b=mk('button',P+'more-bar',lbl);b.type='button';sa(b,'data-ag-diff-act',act);b.addEventListener('click',(ev)=>{stopEv(ev);fn(b);});bodyEl.appendChild(b);};
if(!expanded&&(allRows.length>PREVIEW_LIMIT||Boolean(totalStats?.truncated))&&isFn(onExpandAll)){
const rem=Math.max(0,Math.max(allRows.length,Number(totalStats?.totalLines)||0)-rows.length);
mkMore('expand-all',rem>0?getUiText('inlineDiffExpandAll','Expand all ({n} more lines)').replace('{n}',String(rem)):getUiText('inlineDiffExpandAllPlain','Expand all'),onExpandAll);
}else if(expanded&&(Boolean(totalStats?.truncated)||Number(totalStats?.totalLines)>rows.length||lines.length>=MAX_CLIENT_LINES)&&isFn(onOpenSb))mkMore('open-sidebar',getUiText('inlineDiffLargeExpandBtn'),onOpenSb);
return{focusAnchor};
}
syncTop(topEl,actsEl,'');
if(stateKind==='loading'){bodyEl.appendChild(mk('div',P+'loading',getUiText('inlineDiffLoading','Loading diff...')));return{focusAnchor:null};}
bodyEl.appendChild(mk('div',P+'empty',stateKind==='binary'?getUiText('inlineDiffBinary'):stateKind==='sensitive'?getUiText('inlineDiffSensitive'):getUiText('inlineDiffNoPreview')));
return{focusAnchor:null};
}

function findChipWrap(badgeEl){
if(!badgeEl)return null;
for(let d=0,cur=badgeEl.parentElement;d<4&&cur;d++,cur=cur.parentElement){
const tag=tagU(cur);if(tag==='BODY'||tag==='MAIN'||(cur.classList?.contains?.('group')&&cur.classList?.contains?.('w-full'))||ga(cur,'data-testid')==='tool-call-row')break;
if(Array.from(cur.childNodes||[]).some((n)=>n?.nodeType===3&&String(n.nodeValue||'').trim().length>0))continue;
const kids=Array.from(cur.children||[]).filter(isEl);
if(kids.length===2){const o=kids.find((k)=>k!==badgeEl&&!k.contains?.(badgeEl)),tx=String(o?.textContent||'').trim();const iv=Boolean(o&&!o.querySelector?.('[data-testid="entity-pill"], .inline-pill, svg, img')&&tx&&!/[./\\]/.test(tx)&&/^(?:created|edited|updated|deleted|modified|wrote|renamed|added|removed|\u5df2(?:\u521b\u5efa|\u7f16\u8f91|\u66f4\u65b0|\u5220\u9664|\u4fee\u6539|\u5199\u5165|\u91cd\u547d\u540d|\u6dfb\u52a0|\u79fb\u9664|\u5efa\u7acb|\u7de8\u8f2f|\u522a\u9664|\u5beb\u5165)|(?:\u4f5c\u6210|\u7de8\u96c6|\u66f4\u65b0|\u524a\u9664)\u6e08\u307f|(?:\uc0dd\uc131|\ud3b8\uc9d1|\uc5c5\ub370\uc774\ud2b8|\uc0ad\uc81c)\ud568)$/i.test(tx));if(o&&!iv)return cur;}
}
return null;
}
function syncChips(scope=null){
if(isDead()||!doc?.querySelectorAll)return;
let badges;
if(scope&&scope!==doc){
const list=Array.isArray(scope)?scope:[scope],seen=new Set();
badges=[];
for(let i=0;i<list.length;i++){
const sc=list[i];if(!sc||sc.isConnected===false)continue;
if(ga(sc,'data-testid')==='diff-line-count'){if(!seen.has(sc)){seen.add(sc);badges.push(sc);}}
else if(isFn(sc.querySelectorAll))for(const b of qa(sc,S_CNT))if(!seen.has(b)){seen.add(b);badges.push(b);}
}
}else badges=qa(doc,S_CNT);
if(!badges.length)return;
mut(()=>{
for(const b of badges){
if(!b||cl(b,S_CHG))continue;
const bTxt=String(b.textContent||''),pc=b._agSyncedChip;
if(b._agSyncedTxt===bTxt&&!ga(b,'data-tooltip-id')&&(!pc||(pc.isConnected!==false&&ga(pc,'data-ag-diff-chip')==='1')))continue;
const tip=ga(b,'data-tooltip-id');if(tip){b._agOrigTooltipId=tip;ra(b,'data-tooltip-id');}
for(const sp of b.children||[]){if(!isEl(sp))continue;const st=String(sp.textContent||'').trim();if(/^\+[1-9]\d*/.test(st))setA(sp,'data-ag-diff-stat','add');else if(/^-[1-9]\d*/.test(st))setA(sp,'data-ag-diff-stat','del');else if(/^[+-]?0$/.test(st))setA(sp,'data-ag-diff-stat','zero');}
const chip=findChipWrap(b);b._agSyncedTxt=bTxt;b._agSyncedChip=chip||null;if(!chip)continue;
setA(chip,'data-ag-diff-chip','1');
for(let k=0,anc=chip.parentElement;k<3&&anc;k++,anc=anc.parentElement){if(anc.classList?.contains?.('w-full'))break;const cls=String(anc.className||'');if(cls.includes('overflow-hidden')||cls.includes('truncate'))setA(anc,'data-ag-diff-chip-row','1');}
for(const ch of chip.children||[]){if(!isEl(ch)||ch===b||ch.contains?.(b))continue;setA(ch,'data-ag-diff-chip-file','1');const ct=ga(ch,'data-tooltip-id');if(ct){ch._agOrigTooltipId=ct;ra(ch,'data-tooltip-id');}}
}
});
}
function closeCtxMenu(){if(!ctxMenu)return false;const el=ctxMenu;ctxMenu=null;mut(()=>{try{el.remove();}catch{}});return true;}
function openCtxMenu(ev,badgeEl){
if(isDead()||!doc?.body||!badgeEl)return false;
closeCtxMenu();
if(isFn(win?.dispatchEvent)){try{const C=win.CustomEvent||(typeof CustomEvent==='function'?CustomEvent:null);win.dispatchEvent(C?new C('ag-prism:ctx-open',{detail:{source:'inline-diff'}}):{type:'ag-prism:ctx-open',detail:{source:'inline-diff'}});}catch{}}
const rowEl=findHostRow(badgeEl),isOpen=ga(badgeEl,'data-ag-inline-diff-open')==='1',payload=extractInlineDiffPayload(badgeEl,rowEl,win);
const menu=markNoTrOwned(mk('div','ag-cs-diff-ctx-menu'));sa(menu,'role','menu');
const addItem=(ic,lbl,fn)=>{const b=mk('button','ag-cs-diff-ctx-item',null,mkSvg(ic,13),mk('span','',lbl));b.type='button';sa(b,'role','menuitem');b.addEventListener('click',(e)=>{stopEv(e);closeCtxMenu();fn();});menu.appendChild(b);};
addItem(isOpen?'close':'chevDown',isOpen?getUiText('inlineDiffMenuCollapse'):getUiText('inlineDiffMenuExpand'),()=>toggleInlineDiffPreview(badgeEl));
addItem('external',getUiText('inlineDiffOpenSidebar'),()=>{allowNative=true;try{badgeEl.click?.();}finally{allowNative=false;}});
if(payload.uri)addItem('moreDots',getUiText('inlineDiffMenuCopyPath'),()=>{try{win?.navigator?.clipboard?.writeText?.(String(payload.uri).replace(/^file:\/\/\/?/i,''));}catch{}});
const vw=Number(win?.innerWidth)||1280,vh=Number(win?.innerHeight)||800;
if(menu.style){menu.style.left=`${Math.max(8,Math.min(vw-208,Math.round(Number(ev?.clientX)||0)))}px`;menu.style.top=`${Math.max(8,Math.min(vh-124,Math.round(Number(ev?.clientY)||0)))}px`;menu.style.pointerEvents='auto';menu.style.contain='layout style';}
mut(()=>{const host=ensurePortal();if(host)host.appendChild(menu);});ctxMenu=menu;return true;
}
function shouldAnim(){
if(!win?.requestAnimationFrame||!doc?.getElementById)return false;
if(!byId(INLINE_DIFF_STYLE_ID)&&!byId('ag-prism-css')&&!byId('prism-style'))return false;
if((getCfg()||{}).motionLevel==='off'||ga(doc.documentElement,'data-ag-cs-motion')==='off')return false;
if(isFn(win.__agPrismReducedMotion))return!win.__agPrismReducedMotion(doc,win);
return ga(doc.documentElement,'data-ag-cs-ignore-rm')==='1'||!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}
function clearBoxTimers(b){
if(!b)return;
for(const k of['_agCloseTimer','_agSettleTimer'])if(b[k]){clearTimeout(b[k]);animTimers.delete(b[k]);b[k]=0;}
if(b._agFocusRaf){try{win?.cancelAnimationFrame?.(b._agFocusRaf);}catch{}focusRafs.delete(b._agFocusRaf);b._agFocusRaf=0;}
}

function toggleInlineDiffPreview(chipOrBadge,opts=null){
if(isDead()||!doc||!chipOrBadge)return false;
const badgeEl=ga(chipOrBadge,'data-testid')==='diff-line-count'?chipOrBadge:qs(chipOrBadge,S_CNT)||chipOrBadge;if(!badgeEl)return false;
const rowEl=findHostRow(badgeEl);if(!rowEl?.parentNode)return false;
const chipEl=cl(badgeEl,'[data-ag-diff-chip="1"]')||findChipWrap(badgeEl);
const AO='data-ag-inline-diff-open',AH='data-ag-inline-diff-host',AA='data-ag-diff-anim',AS='data-ag-diff-state',BC=P+'box';
const nextSib=rowEl.nextElementSibling,noAnim=Boolean(opts&&opts.noAnim===true),allowAnim=!noAnim&&shouldAnim();
const schedSettle=(b,chk)=>{const tid=setTimeout(()=>{animTimers.delete(tid);b._agSettleTimer=0;if(!isDead()&&b.isConnected!==false&&(!chk||ga(b,AS)==='open'))mut(()=>ra(b,AA));},165);b._agSettleTimer=tid;animTimers.add(tid);};
if(nextSib?.classList?.contains(BC)&&nextSib._agDiffBadge===badgeEl){
if((ga(nextSib,AS)||'open')==='closing'){
if(opts&&opts.closeOnly)return true;
clearBoxTimers(nextSib);
mut(()=>{if(allowAnim)sa(nextSib,AA,'1');sa(nextSib,AS,'open');sa(badgeEl,AO,'1');if(chipEl)sa(chipEl,AO,'1');sa(rowEl,AH,'1');});
if(allowAnim)schedSettle(nextSib,false);stats.inlineDiffToggleCount++;return true;
}
if(opts&&opts.openOnly)return true;
clearBoxTimers(nextSib);nextSib._agDiffReqId=0;
if(allowAnim){
mut(()=>{ra(badgeEl,AO);if(chipEl)ra(chipEl,AO);sa(nextSib,AA,'1');sa(nextSib,AS,'closing');});
const tid=setTimeout(()=>{animTimers.delete(tid);nextSib._agCloseTimer=0;if(!isDead())mut(()=>{if(nextSib.parentNode)nextSib.remove();if(!rowEl.nextElementSibling?.classList?.contains(BC))ra(rowEl,AH);});},130);
nextSib._agCloseTimer=tid;animTimers.add(tid);
}else mut(()=>{nextSib.remove();ra(badgeEl,AO);if(chipEl)ra(chipEl,AO);ra(rowEl,AH);});
stats.inlineDiffToggleCount++;return true;
}
if(opts&&opts.closeOnly)return false;
const payload=extractInlineDiffPayload(badgeEl,rowEl,win);
if(!payload.lines.length&&!(payload.uri&&isFn(win?.__agPrismInlineDiffCall)))return false;
const stepStats={additions:payload.additions||0,deletions:payload.deletions||0,isCreated:Boolean(payload.isCreated)};
const openSb=()=>{allowNative=true;try{badgeEl.click?.();}finally{allowNative=false;}};
const floatActs=createFloatActs(openSb,()=>toggleInlineDiffPreview(badgeEl,{closeOnly:true,noAnim})),topBar=mk('div',P+'top is-compact',null,floatActs);
const body=mk('div',P+'body'),box=markNoTrOwned(mk('div',BC,null,mk('div',P+'card',null,topBar,body)));
sa(box,'data-ag-cs-inline-diff','1');box._agDiffBadge=badgeEl;box._agDiffReqId=0;
let curLines=[],curMode='',curTotalStats=null,expanded=false,didFocus=false,initAnchor=null;
const schedFocus=(an)=>{
if(!an||didFocus||isDead()||box.isConnected===false||!box.parentNode)return;
didFocus=true;
const run=()=>{if(box._agFocusRaf){focusRafs.delete(box._agFocusRaf);box._agFocusRaf=0;}if(!isDead()&&box.isConnected!==false&&an.parentNode===body)scrollFocus(body,an);};
if(isFn(win?.requestAnimationFrame)){const rid=win.requestAnimationFrame(run);box._agFocusRaf=rid;focusRafs.add(rid);}else run();
};
const draw=(defer)=>{const res=renderBody(body,curLines,'lines',curMode,curTotalStats,{expanded,onExpandAll,onOpenSb:openSb,topBar,floatActs,stepStats});if(defer)initAnchor=res.focusAnchor;else schedFocus(res.focusAnchor);};
const onExpandAll=(btnEl)=>{
if(expanded)return;
const done=(r)=>{expanded=true;mut(()=>{sa(box,'data-ag-diff-expanded','1');if(r?.ok&&Array.isArray(r.lines)&&r.lines.length){curLines=r.lines;curMode=r.mode||curMode;curTotalStats=r;}draw(false);});};
if(!curTotalStats?.truncated||!payload.uri||!isFn(win?.__agPrismInlineDiffCall)){done(null);return;}
if(btnEl){btnEl.disabled=true;btnEl.textContent=getUiText('inlineDiffLoading','Loading diff...');}
const req=requestDaemon(payload.uri,stepStats,true);if(!req){done(null);return;}
const eid=req.reqId;box._agDiffReqId=eid;
const finish=(r)=>{if(!isDead()&&box.isConnected!==false&&box._agDiffReqId===eid)done(r);};
if(req.cached)finish(req.cached);else req.promise.then(finish);
};
const applyResp=(resp,defer)=>{
if(resp?.ok&&Array.isArray(resp.lines)&&resp.lines.length>0){curLines=resp.lines;curMode=resp.mode||'git-diff';curTotalStats=resp;draw(defer);}
else renderBody(body,[],resp?.mode==='binary'?'binary':resp?.error==='blocked_sensitive'?'sensitive':'empty','',null,{topBar,floatActs});
};
let pendingRpc=null;
if(payload.lines.length){curLines=payload.lines;curMode=payload.source||'step-patch';curTotalStats={totalLines:payload.totalLines||payload.lines.length,truncated:false};draw(true);}
else{pendingRpc=requestDaemon(payload.uri,stepStats,false);if(pendingRpc?.cached){applyResp(pendingRpc.cached,true);pendingRpc=null;}else{renderBody(body,[],'loading','',null,{topBar,floatActs});if(pendingRpc)box._agDiffReqId=pendingRpc.reqId;}}
sa(box,AS,'open');if(allowAnim)sa(box,AA,'1');
mut(()=>{if(nextSib?.classList?.contains(BC)){clearBoxTimers(nextSib);nextSib._agDiffReqId=0;nextSib.remove();}rowEl.parentNode.insertBefore(box,rowEl.nextElementSibling||null);sa(badgeEl,AO,'1');if(chipEl)sa(chipEl,AO,'1');sa(rowEl,AH,'1');});
if(initAnchor)schedFocus(initAnchor);
if(allowAnim)schedSettle(box,true);
if(pendingRpc){const eid=pendingRpc.reqId;pendingRpc.promise.then((r)=>{if(!isDead()&&box.isConnected!==false&&box._agDiffReqId===eid)mut(()=>applyResp(r,false));});}
stats.inlineDiffToggleCount++;return true;
}

function resolveBadge(t){if(!t?.closest)return null;const d=cl(t,S_CNT);if(d&&!cl(d,S_CHG))return d;const b=qs(cl(t,'[data-ag-diff-chip="1"]'),S_CNT);return b&&!cl(b,S_CHG)?b:cl(t,_C+'box')?._agDiffBadge||null;}
function findPrefetchBadge(t){
if(!isEl(t))return null;
let cur=t,hit=null;
for(let i=0;i<4&&cur;i++,cur=cur.parentElement){
if(cur.classList?.contains?.(P+'box'))return null;
if(ga(cur,'data-testid')==='diff-line-count'){hit=cur;break;}
if(ga(cur,'data-ag-diff-chip')==='1'||ga(cur,'data-ag-diff-chip-file')==='1'||tagU(cur)==='BUTTON'){
const b=qs(cur,S_CNT);
if(b){hit=b;break;}
}
}
if(!hit||cl(hit,S_CHG)||!cl(hit,'[data-testid="conversation-view"],[data-testid="tool-call-row"],[data-ag-tool-row="1"],[data-ag-diff-chip="1"]'))return null;
return hit;
}
function findPrefetchRow(badgeEl){
return cl(badgeEl,'[data-testid="tool-call-row"], [data-ag-tool-row="1"], [data-ag-diff-chip="1"], button, [role="button"]')||badgeEl?.parentElement||null;
}
const clearHover=()=>{if(hoverTmr){clearTimeout(hoverTmr);hoverTmr=0;}};
const onClick=(ev)=>{try{const t=ev?.target;if(isDead()||!t?.closest)return;if(ctxMenu&&!cl(t,'.ag-cs-diff-ctx-menu'))closeCtxMenu();if(!allowNative&&!cl(t,_C+'box')){const db=resolveBadge(t);if(db){if(toggleInlineDiffPreview(db))stopEv(ev);return;}}if(cl(t,'button, [role="button"]')){if(syncTmr)clearTimeout(syncTmr);syncTmr=setTimeout(()=>{syncTmr=0;if(!isDead())syncChips();},24);}}catch{}};
const onPtrDown=(ev)=>{try{if(!isDead()&&ctxMenu&&(!ev?.target?.closest||!cl(ev.target,'.ag-cs-diff-ctx-menu')))closeCtxMenu();}catch{}};
const onCtxMenu=(ev)=>{try{if(isDead()||!ev?.target?.closest)return;const t=ev.target,db=resolveBadge(t);if(!db||ev.shiftKey){closeCtxMenu();return;}if(cl(t,_C+'box')&&String(win?.getSelection?.()||'').trim().length>0){closeCtxMenu();return;}if(openCtxMenu(ev,db))stopEv(ev);}catch{}};
const onKeyDown=(ev)=>{try{if(!isDead()&&ev?.key==='Escape'&&ctxMenu&&closeCtxMenu())stopEv(ev);}catch{}};
const onPtrOver=(ev)=>{try{const t=ev?.target;if(isDead()||!t)return;if(!isFn(win?.__agPrismInlineDiffCall)){clearHover();return;}const db=findPrefetchBadge(t);if(!db||ga(db,'data-ag-inline-diff-open')==='1'){clearHover();return;}clearHover();hoverTmr=setTimeout(()=>{hoverTmr=0;if(isDead()||db.isConnected===false)return;const p=extractInlineDiffPayload(db,findPrefetchRow(db),win);if(p.uri&&!p.lines.length)requestDaemon(p.uri,{additions:p.additions||0,deletions:p.deletions||0,isCreated:Boolean(p.isCreated)},false);},110);}catch{}};
const onPtrOut=(ev)=>{try{if(hoverTmr&&!findPrefetchBadge(ev?.relatedTarget))clearHover();}catch{}};
const onScroll=(ev)=>{try{if(ctxMenu&&!(ev?.target&&ctxMenu.contains?.(ev.target)))closeCtxMenu();}catch{}};
const onBlur=()=>{try{if(ctxMenu)closeCtxMenu();}catch{}};
const onBus=(ev)=>{try{if(ev?.detail?.source!=='inline-diff')closeCtxMenu();}catch{}};
const EVS=[['click',onClick,true],['pointerdown',onPtrDown,true],['contextmenu',onCtxMenu,true],['keydown',onKeyDown,true],['pointerover',onPtrOver,{passive:true}],['pointerout',onPtrOut,{passive:true}],['scroll',onScroll,{capture:true,passive:true}],['blur',onBlur,false],['resize',onBlur,false],['ag-prism:ctx-open',onBus,false]];
if(isFn(win?.addEventListener))for(const[t,fn,o]of EVS)win.addEventListener(t,fn,o);
ensureStyle();

function unbindHooks(){hookT=baseT;hookGetLang=baseGetLang;hookMut=baseMut;hookSetA=baseSetA;}
function sync(nextCfg,hooks){if(isDead())return;if(isObj(nextCfg))cfg={...cfg,...nextCfg};if(isObj(hooks)){if(isFn(hooks.t))hookT=hooks.t;if(isFn(hooks.getLang))hookGetLang=hooks.getLang;if(isFn(hooks.runGuardedMut))hookMut=hooks.runGuardedMut;if(isFn(hooks.setAttrIfChanged))hookSetA=hooks.setAttrIfChanged;}ensureStyle();syncChips(hooks?.scope||hooks?.scopes||null);}
function destroy(){
if(dead)return;dead=true;
for(const tid of animTimers)clearTimeout(tid);animTimers.clear();
for(const rid of focusRafs){try{win?.cancelAnimationFrame?.(rid);}catch{}}focusRafs.clear();clearHover();
if(syncTmr){clearTimeout(syncTmr);syncTmr=0;}closeCtxMenu();
for(const e of pending.values()){if(e?.timer)clearTimeout(e.timer);try{e?.resolve?.(null);}catch{}}pending.clear();inflight.clear();cache.clear();
if(win&&win.__agPrismInlineDiffResolve===onResolve){try{delete win.__agPrismInlineDiffResolve;}catch{}}
if(isFn(win?.removeEventListener))for(const[t,fn,o]of EVS){try{win.removeEventListener(t,fn,o);}catch{}}
if(isFn(doc?.querySelectorAll)){
mut(()=>{
for(const s of[_C+'box','.ag-cs-diff-ctx-menu'])qa(doc,s).forEach((n)=>n.remove());
const pt=byId(PORTAL_ID)||qs(doc.body,'#'+PORTAL_ID);if(pt&&ga(pt,'data-ag-owned')==='1'&&!(pt.children&&pt.children.length))pt.remove();
qa(doc,`${S_CNT}, [data-ag-diff-chip-file="1"]`).forEach((el)=>{if(el._agOrigTooltipId){sa(el,'data-tooltip-id',el._agOrigTooltipId);delete el._agOrigTooltipId;}delete el._agSyncedTxt;delete el._agSyncedChip;});
for(const k of'diff-chip|diff-chip-file|diff-chip-row|diff-stat|diff-focus|diff-focus-badge|inline-diff-open|inline-diff-host|diff-anim|diff-state|diff-expanded|cs-inline-diff'.split('|'))qa(doc,`[data-ag-${k}]`).forEach((el)=>ra(el,'data-ag-'+k));
});
}
mut(()=>{try{(byId(INLINE_DIFF_STYLE_ID)||styleEl)?.remove?.();}catch{}});
styleEl=null;unbindHooks();
if(win&&win.__agPrismInlineDiff===selfApi){try{delete win.__agPrismInlineDiff;}catch{}}
if(G&&G.__agPrismInlineDiff===selfApi){try{delete G.__agPrismInlineDiff;}catch{}}
}

selfApi={sync,unbindHooks,toggleInlineDiffPreview,closeMenuIfOpen:closeCtxMenu,getDebugState:()=>({inlineDiffToggleCount:stats.inlineDiffToggleCount,cacheSize:cache.size,pendingSize:pending.size,menuOpen:Boolean(ctxMenu),styleMounted:Boolean(byId(INLINE_DIFF_STYLE_ID)),destroyed:Boolean(dead)}),destroy,extractInlineDiffPayload:(b,r)=>extractInlineDiffPayload(b,r,win)};
return selfApi;
}

const W=typeof window!=='undefined'?window:G,D=typeof document!=='undefined'?document:W?.document||null;
if(W){try{W.__agPrismInlineDiffFactory=createInlineDiffClient;}catch{}}
if(G&&G!==W){try{G.__agPrismInlineDiffFactory=createInlineDiffClient;}catch{}}
if(W&&D&&isFn(D.createElement)){try{W.__agPrismInlineDiff?.destroy?.();}catch{}try{const inst=createInlineDiffClient({win:W,doc:D});W.__agPrismInlineDiff=inst;if(G&&G!==W)G.__agPrismInlineDiff=inst;inst.sync();}catch{}}
if(typeof module==='object'&&module.exports){module.exports={STYLE_ID:INLINE_DIFF_STYLE_ID,PORTAL_ID,INLINE_DIFF_CSS,parseUnifiedDiffLines,buildPairDiffLines,extractInlineDiffPayload,createInlineDiffClient};}
})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this);
