// Obsidian Prism — Ch23 Prompt Enhancer 9 语种前端文案表（0 外部依赖，去 yue，非 CJK 0 汉字）
// 采用「键名一次 + 各语种按列取值」的紧凑表结构，由 buildText 还原为与既有契约完全一致的行式对象。
// 微文案原则：400px 便签内一行不折行；错误统一「发生了什么|可能原因」两段式，三段式层级由排版表达。
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  // 键名 / 语种 / 错误码一律用「逗号分隔字符串 + split」存储：编译器可对整串做字典压缩，比数组字面量省约 180 B
  const LOCALE_ORDER = 'zh-CN,zh-TW,en,ja,ko,es,fr,de,tr'.split(',');
  const KEY_ORDER = 'button,buttonTitle,loading,cancel,close,copy,copied,retry,replace,restore,restoreTitle,restored,restoreConflict,replaced,emptyInput,tooLong,replaceConflict,bridgeOffline,failed,cancelled,tokenWarning,langWarning,charCount,tabSuggest,tabNotes,pArchitecture,pDebug,pConcise,pElaborate,ctxRecent,stop,regen,insert,viewDiff,viewClean,nSearch,nNew,nFromDraft,nTitle,nBody,nSave,nEmptyHint,nNoMatch,nClear,nPin,nDelete,nUndo,nDeleted,nAll,nCount,nPinned,sRefresh,sLoading,sEmpty,sDisabled,sDisabledHint,stStreaming,eCheckAi,e0,e1,e2,e4'.split(',');
  // 错误码顺序：0 no_profile / 1 auth_failed / 2 rate_limited / 3 network_error / 4 timeout / 5 empty_prompt / 6 prompt_too_long / 7 provider_error
  const ERROR_CODES = Object.freeze('no_profile,auth_failed,rate_limited,network_error,timeout,empty_prompt,prompt_too_long,provider_error'.split(','));
  // 错误码 -> 文案键：3/5/6/7 复用同义的单例键（同一句意思只写一遍）
  const ERROR_KEYS = 'e0,e1,e2,bridgeOffline,e4,emptyInput,tooLong,failed'.split(',');

  // 全部文案压成单个字符串（列间 LSEP、键间 KSEP，均为文案中绝不出现的 ASCII），运行时 split 还原为列数组。
  // 单一字符串让编译器对 9 语种重复短语做字典压缩，比逐条字面量省约 2.3 KB 编译体积。
  const RAW = '优化~优化当前提示词~优化中...~取消~关闭~复制~已复制~重试~替换草稿~还原~还原原始草稿~已还原原始草稿~草稿已改，未自动还原。~已替换为优化结果~草稿为空。|先输入。~超 1 万字。|精简后重试。~草稿已变更，仍替换？~无法连接服务。|检查网络或代理。~服务出错。|检查模型或重试。~已取消。~关键标识可能被改写。~输出语言与原文不一致。~字符~建议~便签~架构~排障~精简~扩写~近 3 轮~停止~重生成~插入~词级对比~纯净预览~搜索~新建~存草稿~标题~正文~保存~标题和正文必填。~没有匹配的便签。~清空筛选~置顶~删除~撤回~已删除~全部便签~条~置顶便签~刷新~生成中...~暂无建议。~灵感建议未开启~在设置中启用；置顶便签仍可用。~生成中~检查 AI 配置~无 AI 配置。|在设置中绑定。~认证失败。|检查 API 密钥。~请求过频。|稍后重试。~响应超时。|重试或换模型。{}優化~優化目前提示詞~優化中...~取消~關閉~複製~已複製~重試~替換草稿~還原~還原原始草稿~已還原原始草稿~草稿已改，未自動還原。~已替換為優化結果~草稿為空。|先輸入。~超 1 萬字。|精簡後重試。~草稿已變更，仍替換？~無法連線服務。|檢查網路或代理。~服務出錯。|檢查模型或重試。~已取消。~關鍵識別字可能被改寫。~輸出語言與原文不一致。~字元~建議~便籤~架構~排障~精簡~擴寫~近 3 輪~停止~重生成~插入~詞級對比~純淨預覽~搜尋~新建~存草稿~標題~正文~儲存~標題和正文必填。~沒有相符的便籤。~清空篩選~置頂~刪除~撤回~已刪除~全部便籤~條~置頂便籤~重新整理~生成中...~暫無建議。~靈感建議未開啟~在設定中啟用；置頂便籤仍可用。~生成中~檢查 AI 設定~無 AI 設定。|在設定中綁定。~認證失敗。|檢查 API 金鑰。~請求過頻。|稍後重試。~回應逾時。|重試或換模型。{}Enhance~Enhance current prompt~Enhancing...~Cancel~Close~Copy~Copied~Retry~Replace draft~Restore~Restore original draft~Draft restored~Draft edited; auto-restore skipped.~Draft replaced~Empty draft.|Write a prompt first.~Over 10,000 chars.|Trim draft and retry.~Draft changed; kept yours. Replace anyway?~Cannot reach service.|Check network or proxy.~Provider error.|Check model or retry.~Cancelled.~Protected identifiers may have changed.~Output language differs from draft.~chars~Suggest~Notes~Architecture~Debug~Concise~Elaborate~Last 3 turns~Stop~Regenerate~Insert~Word diff~Clean view~Search~New~Save draft~Title~Body~Save~Title and body required.~No matching notes.~Clear filter~Pin~Delete~Undo~Deleted~All notes~notes~Pinned notes~Refresh~Generating...~No suggestions yet.~Suggestions are off~Enable in settings; pinned notes still work.~Streaming~Check AI profile~No AI profile.|Bind one in settings.~Auth failed.|Check API key.~Rate limited.|Wait and retry.~Timed out.|Retry or switch model.{}最適化~現在のプロンプトを最適化~最適化中...~キャンセル~閉じる~コピー~コピーしました~再試行~下書きを置換~元に戻す~元の下書きを復元~下書きを復元しました~下書き変更。自動復元をスキップ。~最適化結果に置換~下書きが空。|先に入力。~上限超過。|1 万字以内に。~下書きが変更。置換しますか？~接続不可。|ネットワーク確認。~エラー。|モデルを確認。~キャンセルしました。~識別子が変更された可能性。~出力言語が原文と異なります。~文字~提案~メモ~設計~切分~簡潔~詳述~直近 3 往復~停止~再生成~挿入~単語差分~プレビュー~検索~新規~下書き保存~タイトル~本文~保存~タイトルと本文は必須。~一致するメモがありません。~絞り込み解除~ピン留め~削除~取消~削除済み~全メモ~件~ピン留めメモ~更新~生成中...~提案はありません。~提案はオフです~設定で有効化。ピン留めメモは挿入可。~生成中~AI 設定を確認~AI 設定なし。|設定で作成。~認証失敗。|API キーを確認。~リクエスト過多。|後で再試行。~タイムアウト。|再試行かモデル変更。{}개선~현재 프롬프트 개선~개선 중...~취소~닫기~복사~복사됨~다시 시도~초안 교체~복원~원본 초안 복원~초안을 복원했습니다~초안 수정으로 자동 복원 건너뜀.~개선된 프롬프트로 교체~초안이 비었습니다.|프롬프트를 쓰세요.~1만 자 초과.|줄여서 재시도.~초안이 변경됨. 교체할까요?~연결 불가.|네트워크 확인.~오류 발생.|모델 확인.~취소되었습니다.~식별자가 변경되었을 수 있습니다.~출력 언어가 원문과 다릅니다.~자~제안~메모~설계~디버깅~간결~상세~최근 3턴~중지~재생성~삽입~단어 비교~미리보기~검색~새로~초안 저장~제목~본문~저장~제목과 본문은 필수.~일치하는 메모가 없습니다.~필터 지우기~고정~삭제~되돌리기~삭제됨~전체 메모~개~고정 메모~새로 고침~생성 중...~제안이 없습니다.~제안 기능이 꺼짐~설정에서 켜세요. 고정 메모는 삽입 가능.~생성 중~AI 설정 확인~AI 설정 없음.|설정에서 생성.~인증 실패.|API 키 확인.~요청 과다.|잠시 후 재시도.~시간 초과.|재시도 또는 모델 변경.{}Mejorar~Mejorar el prompt actual~Mejorando...~Cancelar~Cerrar~Copiar~Copiado~Reintentar~Reemplazar~Restaurar~Restaurar borrador~Borrador restaurado~Borrador editado; sin restaurar.~Borrador reemplazado~Borrador vacio.|Escribe algo.~Mas de 10,000 caracteres.|Recorta.~El borrador cambio. Reemplazar?~Sin conexion.|Revisa red o proxy.~Error.|Revisa el modelo.~Cancelada.~Identificadores pueden haber cambiado.~Idioma de salida distinto al borrador.~caracteres~Sugerir~Notas~Arquitectura~Depurar~Conciso~Detallado~Ultimos 3 turnos~Detener~Regenerar~Insertar~Diff por palabra~Vista limpia~Buscar~Nueva~Guardar borrador~Titulo~Cuerpo~Guardar~Titulo y cuerpo obligatorios.~Sin notas coincidentes.~Limpiar filtro~Fijar~Eliminar~Deshacer~Eliminada~Todas las notas~notas~Notas fijadas~Actualizar~Generando...~Sin sugerencias.~Sugerencias desactivadas~Activalas en ajustes; notas fijadas siguen.~Generando~Revisar perfil IA~Sin perfil IA.|Crea uno en ajustes.~Fallo de auth.|Revisa la clave API.~Limite de tasa.|Espera y reintenta.~Tiempo agotado.|Reintenta o cambia modelo.{}Ameliorer~Ameliorer le prompt actuel~Amelioration...~Annuler~Fermer~Copier~Copie~Reessayer~Remplacer~Restaurer~Restaurer brouillon~Brouillon restaure~Brouillon modifie ; non restaure.~Brouillon remplace~Brouillon vide.|Ecrivez.~Trop long.|Raccourcissez.~Le brouillon a change. Remplacer ?~Injoignable.|Verifiez reseau ou proxy.~Erreur.|Verifiez le modele.~Annulee.~Identifiants peut-etre modifies.~La langue de sortie differe du brouillon.~caracteres~Suggerer~Notes~Architecture~Deboguer~Concis~Detaille~3 derniers tours~Arreter~Regenerer~Inserer~Diff par mot~Apercu propre~Rechercher~Nouvelle~Enregistrer brouillon~Titre~Corps~Enregistrer~Titre et corps obligatoires.~Aucune note correspondante.~Effacer filtre~Epingler~Supprimer~Annuler~Supprimee~Toutes les notes~notes~Notes epinglees~Actualiser~Generation...~Aucune suggestion.~Suggestions desactivees~Activez-les dans les reglages ; notes epinglees actives.~Generation~Verifier profil IA~Aucun profil IA.|Creez-en un.~Echec auth.|Verifiez la cle API.~Limite atteinte.|Attendez et reessayez.~Delai depasse.|Reessayez ou changez.{}Optimieren~Aktuellen Prompt optimieren~Optimiere...~Abbrechen~Schliessen~Kopieren~Kopiert~Erneut versuchen~Ersetzen~Wiederherstellen~Entwurf wiederherstellen~Entwurf wiederhergestellt~Entwurf geaendert; nicht wiederhergestellt.~Entwurf ersetzt~Entwurf leer.|Schreibe etwas.~Ueber 10,000 Zeichen.|Kuerzen.~Entwurf geaendert. Trotzdem ersetzen?~Nicht erreichbar.|Netzwerk oder Proxy pruefen.~Anbieterfehler.|Modell pruefen.~Abgebrochen.~Geschuetzte Bezeichner geaendert.~Ausgabesprache weicht vom Entwurf ab.~Zeichen~Vorschlaege~Notizen~Architektur~Fehlersuche~Kompakt~Ausfuehrlich~Letzte 3 Runden~Stopp~Neu erzeugen~Einfuegen~Wort-Diff~Reine Vorschau~Suchen~Neu~Entwurf speichern~Titel~Inhalt~Speichern~Titel und Inhalt erforderlich.~Keine passenden Notizen.~Filter loeschen~Anheften~Loeschen~Rueckgaengig~Geloescht~Alle Notizen~Notizen~Angeheftet~Aktualisieren~Erzeuge...~Keine Vorschlaege.~Vorschlaege deaktiviert~In Einstellungen aktivieren; angeheftete Notizen aktiv.~Erzeugt~KI-Profil pruefen~Kein KI-Profil.|In Einstellungen erstellen.~Auth fehlgeschlagen.|API-Schluessel pruefen.~Zu viele Anfragen.|Warten und erneut.~Zeitueberschreitung.|Erneut oder Modell wechseln.{}Iyilestir~Mevcut istemi iyilestir~Iyilestiriliyor...~Iptal~Kapat~Kopyala~Kopyalandi~Tekrar Dene~Degistir~Geri Al~Taslagi geri yukle~Taslak geri yuklendi~Taslak degisti; geri yuklenmedi.~Taslak degistirildi~Taslak bos.|Bir sey yazin.~10,000 karakter ustu.|Kisaltin.~Taslak degisti. Yine degistirilsin mi?~Ulasilamiyor.|Agi veya proxy kontrol edin.~Saglayici hatasi.|Modeli kontrol edin.~Iptal edildi.~Tanimlayicilar degismis olabilir.~Cikti dili taslaktan farkli.~karakter~Oneri~Notlar~Mimari~Hata ayikla~Ozlu~Detayli~Son 3 tur~Durdur~Yeniden uret~Ekle~Kelime farki~Temiz onizleme~Ara~Yeni~Taslagi kaydet~Baslik~Icerik~Kaydet~Baslik ve icerik zorunlu.~Eslesen not yok.~Filtreyi temizle~Sabitle~Sil~Geri al~Silindi~Tum notlar~not~Sabit notlar~Yenile~Uretiliyor...~Oneri yok.~Oneriler kapali~Ayarlardan acin; sabit notlar aktif.~Uretiliyor~YZ profilini kontrol et~YZ profili yok.|Ayarlardan olusturun.~Kimlik dogrulanmadi.|API anahtarini kontrol edin.~Cok fazla istek.|Bekleyin.~Zaman asimi.|Tekrar deneyin veya degistirin.';
  const COLUMNS = {};
  RAW.split('{}').forEach((col, i) => { COLUMNS[LOCALE_ORDER[i]] = col.split('~'); });

  function buildText() {
    const out = {};
    for (const locale of LOCALE_ORDER) {
      const col = COLUMNS[locale] || COLUMNS.en, row = {};
      for (let i = 0; i < KEY_ORDER.length; i++) row[KEY_ORDER[i]] = col[i];
      out[locale] = Object.freeze(row);
    }
    return Object.freeze(out);
  }

  const CLIENT_TEXT = buildText();

  // 语种识别表：[正则, 归一语种, 额外别名] —— 8 个语种分支同构，一次表驱动覆盖
  const LOCALE_RULES = [
    [/^zh-(?:tw|hk|mo|hant)(?:\b|-)/, 'zh-TW', ['tw', 'hant']],
    [/^zh(?:\b|-)/, 'zh-CN', ['chinese']],
    [/^(?:ja|jp)(?:\b|-)/, 'ja', ['japanese']],
    [/^(?:ko|kr)(?:\b|-)/, 'ko', ['korean']],
    [/^es(?:\b|-)/, 'es', ['spanish']],
    [/^fr(?:\b|-)/, 'fr', ['french']],
    [/^de(?:\b|-)/, 'de', ['german']],
    [/^tr(?:\b|-)/, 'tr', ['turkish', 'turkce', 'türkçe']],
    [/^en(?:\b|-)/, 'en', ['english']],
  ];

  function normalizeLocaleTag(raw) {
    const s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (!s || s === 'auto') return '';
    // yue / zh-yue / cantonese 一律归一 zh-CN（0 独立 yue 词典）
    if (s === 'yue' || s.startsWith('yue-') || s === 'zh-yue' || s.startsWith('zh-yue-') || s.includes('cantonese')) return 'zh-CN';
    for (const [re, tag, aliases] of LOCALE_RULES) if (re.test(s) || aliases.includes(s)) return tag;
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
