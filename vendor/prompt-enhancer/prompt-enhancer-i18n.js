// Obsidian Prism — Ch23 Prompt Enhancer 9 语种前端文案表（0 外部依赖，去 yue，非 CJK 0 汉字）
// 采用「键名一次 + 各语种按列取值」的紧凑表结构，由 buildText 还原为与既有契约完全一致的行式对象。
// 微文案原则：400px 便签内一行不折行；错误统一「发生了什么|可能原因」两段式，三段式层级由排版表达。
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  // 键名 / 语种 / 错误码一律用「逗号分隔字符串 + split」存储：编译器可对整串做字典压缩，比数组字面量省约 180 B
  const LOCALE_ORDER = 'zh-CN,zh-TW,en,ja,ko,es,fr,de,tr'.split(',');
  const KEY_ORDER = 'button,buttonTitle,loading,cancel,close,copy,copied,retry,replace,restore,restoreTitle,restored,restoreConflict,replaced,emptyInput,tooLong,replaceConflict,bridgeOffline,failed,cancelled,tokenWarning,langWarning,charCount,tabNotes,pArchitecture,pDebug,pConcise,pElaborate,ctxRecent,stop,regen,insert,viewDiff,viewClean,nSearch,nNew,nFromDraft,nTitle,nBody,nSave,nEmptyHint,nNoMatch,nClear,nPin,nDelete,nUndo,nDeleted,nCount,sTitle,sRefresh,sEmpty,sGuide,startEnhance,eEmptyGuide,stStreaming,eCheckAi,e0,e1,e2,e4,eHttp'.split(',');
  // 错误码顺序：0 no_profile / 1 auth_failed / 2 rate_limited / 3 network_error / 4 timeout / 5 empty_prompt / 6 prompt_too_long / 7 provider_error / 8 insecure_http_blocked
  const ERROR_CODES = Object.freeze('no_profile,auth_failed,rate_limited,network_error,timeout,empty_prompt,prompt_too_long,provider_error,insecure_http_blocked'.split(','));
  // 错误码 -> 文案键：3/5/6/7 复用同义的单例键（同一句意思只写一遍）
  const ERROR_KEYS = 'e0,e1,e2,bridgeOffline,e4,emptyInput,tooLong,failed,eHttp'.split(',');

  // 全部文案压成单个字符串（列间 LSEP、键间 KSEP，均为文案中绝不出现的 ASCII），运行时 split 还原为列数组。
  // 单一字符串让编译器对 9 语种重复短语做字典压缩，比逐条字面量省约 2.3 KB 编译体积。
  const RAW = '优化~优化当前提示词~优化中...~取消~关闭~复制~已复制~重试~替换草稿~还原~还原原始草稿~已还原~草稿已改，未还原。~已替换~草稿为空。|先输入。~超 1 万字。|请精简。~草稿已改，仍替换？~服务不可达。|检查网络。~服务出错。|检查模型。~已取消。~关键标识可能改写。~输出语言不一致。~字~便签~架构~排障~精简~扩写~近 3 轮~停止~重生成~插入~对比~预览~搜索~新建~存草稿~标题~正文~保存~标题和正文必填。~无匹配便签。~清空筛选~置顶~删除~撤回~已删除~条~灵感建议~刷新~暂无建议~建议未开启 · 去设置 →~开始优化~先写草稿，或去「便签」选。~生成中~检查 AI 配置~无 AI 配置。|去设置绑定。~认证失败。|检查密钥。~请求过频。|稍后重试。~响应超时。|重试或换模型。~远端 HTTP 被拦截。|改用 HTTPS 或开启允许 HTTP。{}優化~優化目前提示詞~優化中...~取消~關閉~複製~已複製~重試~替換草稿~還原~還原原始草稿~已還原~草稿已改，未還原。~已替換~草稿為空。|先輸入。~超 1 萬字。|請精簡。~草稿已改，仍替換？~服務不可達。|檢查網路。~服務出錯。|檢查模型。~已取消。~關鍵識別字可能改寫。~輸出語言不一致。~字~便籤~架構~排障~精簡~擴寫~近 3 輪~停止~重生成~插入~對比~預覽~搜尋~新建~存草稿~標題~正文~儲存~標題和正文必填。~無相符便籤。~清空篩選~置頂~刪除~撤回~已刪除~條~靈感建議~重新整理~暫無建議~建議未開啟 · 去設定 →~開始優化~先寫草稿，或去「便籤」選。~生成中~檢查 AI 設定~無 AI 設定。|去設定綁定。~認證失敗。|檢查金鑰。~請求過頻。|稍後重試。~回應逾時。|重試或換模型。~遠端 HTTP 已攔截。|改用 HTTPS 或開啟允許 HTTP。{}Enhance~Enhance current prompt~Enhancing...~Cancel~Close~Copy~Copied~Retry~Replace draft~Restore~Restore original~Draft restored~Draft edited; skipped.~Draft replaced~Empty draft.|Write first.~Over 10,000 chars.|Trim it.~Draft changed. Replace?~Cannot reach service.|Check network or proxy.~Provider error.|Check model.~Cancelled.~Protected identifiers may have changed.~Output language differs from draft.~chars~Notes~Architecture~Debug~Concise~Elaborate~Last 3 turns~Stop~Regenerate~Insert~Diff~Clean~Search~New~Save draft~Title~Body~Save~Title and body required.~No matching notes.~Clear filter~Pin~Delete~Undo~Deleted~notes~Suggestions~Refresh~No suggestions~Suggestions off · Settings ->~Start Enhance~Write a draft or pick a note.~Streaming~Check AI profile~No AI profile.|Bind in settings.~Auth failed.|Check API key.~Rate limited.|Wait and retry.~Timed out.|Retry or switch model.~Remote HTTP blocked.|Use HTTPS or allow HTTP in settings.{}最適化~現在のプロンプトを最適化~最適化中...~キャンセル~閉じる~コピー~コピー済~再試行~下書きを置換~元に戻す~元に戻す~復元しました~変更済。~置換しました~下書き空。|入力必須。~上限超過。|1万字以内。~変更済。置換？~接続不可。|ネット確認。~エラー。|モデル確認。~中止しました。~識別子変更の恐れ。~出力言語が異なります。~文字~メモ~設計~切分~簡潔~詳述~直近3往復~停止~再生成~挿入~差分~プレビュー~検索~新規~下書き保存~タイトル~本文~保存~タイトル/本文必須。~一致メモなし。~解除~ピン~削除~取消~削除済~件~提案~更新~提案なし~提案オフ · 設定へ →~最適化を開始~下書きかメモ選択。~生成中~AI 設定確認~AI 設定なし。|設定へ。~認証失敗。|キー確認。~過多。|再試行。~タイムアウト。|再試行か変更。~HTTP通信を拒否。|HTTPSか設定でHTTPを許可。{}개선~현재 프롬프트 개선~개선 중...~취소~닫기~복사~복사됨~다시 시도~초안 교체~복원~원본 복원~복원됨~수정됨; 건너뜀.~교체됨~초안 비었음.|먼저 입력.~1만 자 초과.|줄이세요.~변경됨. 교체?~연결 불가.|네트워크 확인.~오류.|모델 확인.~취소됨.~식별자 변경 주의.~출력 언어가 다릅니다.~자~메모~설계~디버깅~간결~상세~최근 3턴~중지~재생성~삽입~비교~미리보기~검색~새로~초안 저장~제목~본문~저장~제목/본문 필수.~일치 메모 없음.~필터 해제~고정~삭제~되돌리기~삭제됨~개~제안~새로고침~제안 없음~제안 꺼짐 · 설정 ->~개선 시작~초안 또는 메모.~생성 중~AI 설정 확인~AI 설정 없음.|설정 추가.~인증 실패.|키 확인.~요청 과다.|재시도.~시간 초과.|재시도/변경.~원격 HTTP 차단됨.|HTTPS 사용 또는 설정에서 허용.{}Mejorar~Mejorar prompt actual~Mejorando...~Cancelar~Cerrar~Copiar~Copiado~Reintentar~Reemplazar~Restaurar~Restaurar original~Restaurado~Editado; omitido.~Reemplazado~Vacio.|Escribe algo.~Mas de 10,000.|Recorta.~Cambio. Reemplazar?~Sin conexion.|Revisa red.~Error.|Revisa modelo.~Cancelada.~Ids modificados.~Idioma distinto.~chars~Notas~Arquitectura~Depurar~Conciso~Detallado~3 turnos~Detener~Regenerar~Insertar~Diff~Limpio~Buscar~Nueva~Guardar borrador~Titulo~Cuerpo~Guardar~Titulo/cuerpo req.~Sin notas.~Limpiar~Fijar~Eliminar~Deshacer~Eliminada~notas~Sugerencias~Actualizar~Sin sugerencias~Sugerencias off · Ajustes ->~Mejorar ahora~Escribe o elige nota.~Generando~Ver perfil IA~Sin perfil IA.|Crea uno.~Fallo auth.|Revisa clave.~Limite tasa.|Reintenta luego.~Tiempo agotado.|Reintenta.~HTTP remoto bloqueado.|Usa HTTPS o permite HTTP en ajustes.{}Ameliorer~Ameliorer ce prompt~Amelioration...~Annuler~Fermer~Copier~Copie~Reessayer~Remplacer~Restaurer~Restaurer brouillon~Restaure~Modifie; ignore.~Remplace~Vide.|Ecrivez.~Trop long.|Raccourcissez.~Modifie. Remplacer?~Injoignable.|Verifiez reseau.~Erreur.|Verifiez modele.~Annulee.~Ids modifies.~Langue differente.~car.~Notes~Architecture~Deboguer~Concis~Detaille~3 tours~Arreter~Regenerer~Inserer~Diff~Propre~Rechercher~Nouvelle~Sauver brouillon~Titre~Corps~Enregistrer~Titre/corps requis.~Aucune note.~Effacer~Epingler~Supprimer~Annuler~Supprimee~notes~Suggestions~Actualiser~Aucune suggestion~Suggestions off · Reglages ->~Lancer~Ecrivez ou note.~Generation~Profil IA~Aucun profil IA.|Creez-en un.~Echec auth.|Cle requise.~Limite.|Reessayez.~Delai depasse.|Reessayez.~HTTP distant bloque.|Utilisez HTTPS ou autorisez HTTP.{}Optimieren~Prompt optimieren~Optimiere...~Abbrechen~Schliessen~Kopieren~Kopiert~Nochmal~Ersetzen~Herstellen~Original laden~Hergestellt~Geaendert.~Ersetzt~Leer.|Text eingeben.~Ueber 10,000.|Kuerzen.~Geaendert. Ersetzen?~Nicht erreichbar.|Netz pruefen.~Fehler.|Modell pruefen.~Abgebrochen.~Bezeichner anders.~Sprache weicht ab.~Zeichen~Notizen~Architektur~Debug~Kompakt~Detail~3 Runden~Stopp~Neu~Einfuegen~Diff~Rein~Suchen~Neu~Als Notiz~Titel~Inhalt~Speichern~Titel/Inhalt noetig.~Keine Notizen.~Filter aus~Anheften~Loeschen~Zurueck~Geloescht~Notizen~Vorschlaege~Neu laden~Keine Vorschlaege~Vorschlaege aus · Einstellungen ->~Optimieren~Entwurf oder Notiz.~Erzeugt~KI-Profil~Kein KI-Profil.|Profil anlegen.~Auth-Fehler.|Key pruefen.~Zu viele Anfragen.|Warten.~Zeitlimit.|Erneut.~HTTP blockiert.|HTTPS nutzen oder HTTP erlauben.{}Iyilestir~Istemi iyilestir~Iyilestiriliyor...~Iptal~Kapat~Kopyala~Kopyalandi~Tekrar Dene~Degistir~Geri Al~Orijinali yukle~Yuklendi~Degisti; atlandi.~Degistirildi~Bos.|Bir sey yazin.~10,000 ustu.|Kisaltin.~Degisti. Degissin mi?~Ulasilamiyor.|Agi kontrol et.~Hata.|Modeli kontrol et.~Iptal edildi.~Ids degisti.~Farkli dil.~kar.~Notlar~Mimari~Hata ayikla~Ozlu~Detayli~3 tur~Durdur~Yenile~Ekle~Fark~Temiz~Ara~Yeni~Not kaydet~Baslik~Icerik~Kaydet~Baslik/icerik gerekli.~Not yok.~Temizle~Sabitle~Sil~Geri al~Silindi~not~Oneriler~Yenile~Oneri yok~Oneriler kapali · Ayarlar ->~Iyilestir~Taslak yaz veya not sec.~Uretiliyor~YZ profilini kontrol et~YZ profili yok.|Ayarlardan ekle.~Auth hatasi.|API anahtarini kontrol et.~Cok istek.|Bekleyin.~Zaman asimi.|Tekrar dene veya degistir.~Uzak HTTP engellendi.|HTTPS kullanin veya HTTP izin verin.';
  const CLIENT_TEXT = {};
  RAW.split('{}').forEach((col, locIdx) => {
   const vals = col.split('~'), row = {};
   KEY_ORDER.forEach((key, keyIdx) => { row[key] = vals[keyIdx]; });
   CLIENT_TEXT[LOCALE_ORDER[locIdx]] = Object.freeze(row);
  });
  Object.freeze(CLIENT_TEXT);

  // 语种识别表：[正则, 归一语种] —— 一次表驱动覆盖前缀与别名
  const LOCALE_RULES = [
   [/^(?:zh-)?yue(?=-|$)|cantonese/, 'zh-CN'],
   [/^(?:zh-(?:tw|hk|mo|hant)(?:\b|-)|tw$|hant$)/, 'zh-TW'],
   [/^(?:zh(?:\b|-)|chinese$)/, 'zh-CN'],
   [/^(?:ja|jp)(?:\b|-)|^japanese$/, 'ja'],
   [/^(?:ko|kr)(?:\b|-)|^korean$/, 'ko'],
   [/^es(?:\b|-)|^spanish$/, 'es'],
   [/^fr(?:\b|-)|^french$/, 'fr'],
   [/^de(?:\b|-)|^german$/, 'de'],
   [/^tr(?:\b|-)|^turk(?:ish|ce)$|^türkçe$/, 'tr'],
   [/^en(?:\b|-)|^english$/, 'en'],
  ];

  function normalizeLocaleTag(raw) {
   const s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
   if (!s || s === 'auto') return '';
   for (const rule of LOCALE_RULES) if (rule[0].test(s)) return rule[1];
   return '';
  }

  function resolveLocale(raw, fallbackDoc) {
    const direct = normalizeLocaleTag(raw);
    if (direct) return direct;
    try {
      const doc = fallbackDoc || (typeof document !== 'undefined' ? document : null);
      const de = doc && doc.documentElement;
      if (de && typeof de.getAttribute === 'function') {
        for (const attr of ['data-ag-cs-lang', 'data-ag-prism-lang', 'lang']) {
          const hit = normalizeLocaleTag(de.getAttribute(attr));
          if (hit) return hit;
        }
      }
      const nav = G && 'navigator' in G ? G.navigator : typeof navigator !== 'undefined' ? navigator : null;
      const navLang = normalizeLocaleTag(nav && nav.language);
      if (navLang) return navLang;
    } catch {}
    return 'en';
  }

  function getClientText(locale, fallbackDoc) {
    const resolved = resolveLocale(locale, fallbackDoc);
    return CLIENT_TEXT[resolved] || CLIENT_TEXT.en;
  }

  function errorText(locale, code, fallbackDoc) {
    const idx = ERROR_CODES.indexOf(String(code || ''));
    const table = getClientText(locale, fallbackDoc);
    const hit = idx >= 0 ? table[ERROR_KEYS[idx]] : '';
    return typeof hit === 'string' && hit ? hit : table.failed;
  }

  const api = Object.freeze({ resolveLocale, getClientText, errorText, ERROR_CODES, CLIENT_TEXT });
  G.__agPrismPromptEnhancerI18n = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__agPrismPromptEnhancerI18n = api;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
