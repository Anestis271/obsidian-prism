// Obsidian Prism -- Ch16 Context Menu & Share Card 11-Locale Dictionary (vendor/context-menu/context-menu-i18n.js)
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const SUPPORTED_LOCALES = Object.freeze([
    'zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR',
  ]);

  const KEYS = [
    'railCopy', 'railCopyMd', 'railPaste', 'railQuote', 'railAskBtw', 'railOpen', 'railCopyPath', 'railReveal',
    'copy', 'copied', 'btwPlain', 'btwSel', 'btwTurn', 'quoteReply', 'planSel',
    'openTurnDiff', 'expandDiff', 'collapseDiff', 'openInSidebar', 'copyFilePath',
    'saveCodeBlock', 'diffWithClipboard', 'copyImage', 'openImageLightbox',
    'forkSubmenu', 'forkHere', 'forkWorktree', 'forkNewWorkspace',
    'shareCard', 'exportMarkdown',
    'renameSession', 'pinSession', 'togglePartition', 'deleteSession', 'newSession',
    'pastePlain', 'clearComposer', 'slashCommands', 'cmdCompact', 'cmdLearn', 'cmdGrillMe', 'cmdPlan',
    'closeTab', 'closeOtherTabs', 'closeRightTabs', 'openExternal',
    'turnDiffBtn', 'moreActions',
    'draftBusy', 'noConv', 'noComposer',
    'shareTitle', 'shareSubtitle', 'themeObsidian', 'themePorcelain', 'includeWatermark',
    'selectAllTurns', 'deselectAllTurns', 'turnLabel', 'userRole', 'assistantRole',
    'copyImageBtn', 'savePngBtn', 'exportMdBtn', 'copiedImageToast', 'savedPngToast', 'exportedMdToast',
    'copyFailedToast', 'noTurnsToast', 'savedFileToast',
    'diffModalTitle', 'diffEmptyClipboard', 'diffNoChanges', 'diffStatsLabel', 'close', 'cancel',
    'copySelection', 'cutSelection', 'toggleFullscreen', 'togglePreviewSource', 'forkUnavailable', 'noTurnDiff',
    'enterFullscreen', 'exitFullscreen', 'widenPreview', 'narrowPreview', 'openToc', 'copyFullMarkdown',
    'copyCode', 'openLink', 'copyLink', 'openInEditor', 'exportMdFile', 'exportMdFileToast',
  ];

  const RAW = {
    'zh-CN': '复制|复制 Markdown|粘贴|引用|侧边追问|打开|复制路径|定位|复制|已复制|打开侧边会话|侧边追问选区|在侧边 /btw 追问本轮|引用追问|基于选区规划|查看本轮变更|展开行内对比|收起行内对比|在右侧栏打开|复制文件路径|代码块另存为|与剪贴板 Diff 对比|复制图片|放大看图|分支会话|原地分支|Worktree 分支|新工作区分支|生成分享长图|导出 Markdown|重命名会话|置顶会话|移入分区|删除会话|新建会话|粘贴为纯文本|清空输入框|快捷命令|/compact 压缩上下文|/learn 沉淀规则|/grill-me 对齐访谈|/plan 制定计划|关闭标签|关闭其他标签|关闭右侧标签|在外部打开|本轮变更|更多操作|主框有草稿，请先发送或清空|请先打开会话|未找到主框|生成分享长图|自由勾选对话轮次，导出 2x 高清长图或 Markdown|炭黑 Obsidian|瓷白 Porcelain|Prism 角标水印|全选|全不选|第 {n} 轮|提问|回复|复制图片|保存 PNG|导出 MD|已复制分享长图|已保存 PNG 长图|已导出 Markdown|剪贴板写入失败|请至少勾选 1 轮对话|已保存文件|代码块与剪贴板 Diff 对比|剪贴板为空或无法读取|与剪贴板内容完全一致|+{a} / -{r}|关闭|取消|复制选中|剪切|切换全屏|切换源码/预览|当前宿主暂不支持分支会话|当前轮次无文件变更|全屏预览|退出全屏|铺满宽屏|舒适居中|打开目录大纲|复制全文 Markdown|复制代码|打开链接|复制链接|在编辑器中打开|导出为 .md 文件|已导出 Markdown 文件',
    'zh-TW': '複製|複製 Markdown|貼上|引用|側邊追問|開啟|複製路徑|定位|複製|已複製|開啟側邊會話|側邊追問選區|在側邊 /btw 追問本輪|引用追問|依選區規劃|檢視本輪變更|展開行內對比|收合行內對比|在右側欄開啟|複製檔案路徑|程式碼區塊另存|與剪貼簿 Diff 對比|複製圖片|放大檢視|分支會話|原地分支|Worktree 分支|新工作區分支|產生分享長圖|匯出 Markdown|重新命名會話|釘選會話|移入分區|刪除會話|新建會話|貼上為純文字|清空輸入框|快捷命令|/compact 壓縮上下文|/learn 沉澱規則|/grill-me 對齊訪談|/plan 擬定計畫|關閉分頁|關閉其他分頁|關閉右側分頁|在外部開啟|本輪變更|更多操作|主框有草稿，請先送出或清空|請先開啟會話|找不到主框|產生分享長圖|自由勾選對話輪次，匯出 2x 高畫質長圖或 Markdown|炭黑 Obsidian|瓷白 Porcelain|Prism 角標浮水印|全選|全不选|第 {n} 輪|提問|回覆|複製圖片|儲存 PNG|匯出 MD|已複製分享長圖|已儲存 PNG 長圖|已匯出 Markdown|剪貼簿寫入失敗|請至少勾選 1 輪對話|已儲存檔案|程式碼區塊與剪貼簿 Diff 對比|剪貼簿為空或無法讀取|與剪貼簿內容完全一致|+{a} / -{r}|關閉|取消|複製選取|剪下|切換全螢幕|切換原始碼/預覽|目前宿主暫不支援分支會話|目前輪次無檔案變更|全螢幕預覽|退出全螢幕|鋪滿寬屏|舒適置中|開啟目錄大綱|複製全文 Markdown|複製程式碼|開啟連結|複製連結|在編輯器中開啟|匯出為 .md 檔案|已匯出 Markdown 檔案',
    en: 'Copy|Copy Markdown|Paste|Quote|Ask /btw|Open|Copy path|Reveal|Copy|Copied|Open side chat|Ask /btw on selection|Ask /btw about this turn|Quote & ask|Plan selection|View turn diff|Expand inline diff|Collapse inline diff|Open in Sidebar|Copy file path|Save code block|Diff with clipboard|Copy image|Open in lightbox|Fork conversation|Fork in place|Fork in worktree|Fork in new workspace|Share image card|Export Markdown|Rename session|Pin session|Move to partition|Delete session|New session|Paste plain text|Clear composer|Slash commands|/compact Context|/learn Save Rules|/grill-me Align|/plan Create Plan|Close tab|Close other tabs|Close tabs to right|Open externally|Turn Diff|More actions|Draft in composer; send or clear first|Open a conversation first|Composer not found|Share Conversation Card|Select turns to render a crisp 2x image or Markdown|Obsidian Dark|Porcelain Light|Obsidian Prism watermark|Select all|Clear|Turn {n}|User|Assistant|Copy image|Save PNG|Export MD|Copied share card image|Saved PNG share card|Exported Markdown|Clipboard write failed|Select at least 1 turn|Saved file|Code Block vs Clipboard Diff|Clipboard is empty or unreadable|Identical to clipboard|+{a} / -{r}|Close|Cancel|Copy selection|Cut|Toggle fullscreen|Toggle source / preview|Fork conversation is unavailable here|No file diffs in this turn|Fullscreen|Exit fullscreen|Full width|Comfortable width|Open outline|Copy full Markdown|Copy code|Open link|Copy link|Open in editor|Export as .md file|Exported Markdown file',
    ja: 'コピー|Markdown コピー|貼り付け|引用|/btw 質問|開く|パスをコピー|表示|コピー|コピー済|サイド会話を開く|選択をサイド質問|このターンを /btw で質問|引用して質問|選択から計画|このターンの差分|インライン差分を展開|インライン差分を閉じる|サイドバーで開く|ファイルパスをコピー|コードを保存|クリップボードと Diff 比較|画像をコピー|拡大表示|会話をフォーク|その場でフォーク|Worktree でフォーク|新しいワークスペースでフォーク|共有ロング画像を作成|Markdown を書き出し|名前を変更|ピン留め|パーティションへ移動|会話を削除|新しい会話|プレーンテキスト貼り付け|入力欄をクリア|コマンド|/compact コンテキスト圧縮|/learn ルール保存|/grill-me 対話調整|/plan 計画作成|タブを閉じる|他のタブを閉じる|右側のタブを閉じる|外部で開く|変更差分|その他の操作|下書きあり。先に送信か消去を|先に会話を開いてください|入力欄が見つかりません|共有ロング画像を作成|ターンを選択して 2x 高精細画像または Markdown を出力|Obsidian ダーク|Porcelain ライト|Prism 透かし|すべて選択|解除|ターン {n}|ユーザー|アシスタント|画像をコピー|PNG 保存|MD 書き出し|共有画像をコピーしました|PNG を保存しました|Markdown を書き出しました|クリップボードに書き込めません|1 つ以上のターンを選択してください|ファイルを保存しました|コードブロックとクリップボードの差分|クリップボードが空または読み取れません|クリップボードと完全に一致しています|+{a} / -{r}|閉じる|キャンセル|選択範囲をコピー|切り取り|フルスクリーン切替|ソース/プレビュー切替|この環境では会話フォークを利用できません|このターンにファイル変更はありません|全画面表示|全画面を終了|ワイド表示|標準幅に戻す|目次を開く|Markdown 全文コピー|コードをコピー|リンクを開く|リンクをコピー|エディタで開く|.md ファイルとして保存|Markdown ファイルを保存しました',
    ko: '복사|Markdown 복사|붙여넣기|인용|/btw 질문|열기|경로 복사|위치 열기|복사|복사됨|사이드 채팅 열기|선택 영역 /btw 질문|이 턴에 대해 /btw 질문|인용 후 질문|선택 영역 계획|이 턴 변경 보기|인라인 차이 펼치기|인라인 차이 접기|사이드바에서 열기|파일 경로 복사|코드 블록 저장|클립보드와 Diff 비교|이미지 복사|크게 보기|대화 포크|현재 위치에서 포크|Worktree에서 포크|새 작업영역에서 포크|공유 긴 이미지 생성|Markdown 내보내기|대화 이름 변경|대화 고정|파티션으로 이동|대화 삭제|새 대화|일반 텍스트 붙여넣기|입력창 비우기|슬래시 명령|/compact 컨텍스트 압축|/learn 규칙 저장|/grill-me 인터뷰 정렬|/plan 계획 수립|탭 닫기|다른 탭 닫기|오른쪽 탭 닫기|외부에서 열기|턴 변경|더 보기|입력창에 초안이 있습니다. 먼저 전송하거나 비우세요|먼저 대화를 여세요|입력창을 찾을 수 없습니다|대화 공유 카드 생성|공유할 턴을 선택해 2x 고해상도 이미지 또는 Markdown 내보내기|Obsidian 다크|Porcelain 라이트|Obsidian Prism 워터마크|전체 선택|선택 해제|턴 {n}|사용자|어시스턴트|이미지 복사|PNG 저장|MD 내보내기|공유 이미지를 복사했습니다|PNG를 저장했습니다|Markdown을 내보냈습니다|클립보드 쓰기 실패|최소 1개 턴을 선택하세요|파일이 저장되었습니다|코드 블록 vs 클립보드 Diff|클립보드가 비어 있거나 읽을 수 없습니다|클립보드 내용과 동일합니다|+{a} / -{r}|닫기|취소|선택 복사|잘라내기|전체 화면 전환|소스/미리보기 전환|여기서는 대화 포크를 사용할 수 없습니다|이 턴에는 파일 변경이 없습니다|전체 화면|전체 화면 종료|전체 너비|읽기 편한 너비|목차 열기|전체 Markdown 복사|코드 복사|링크 열기|링크 복사|편집기에서 열기|.md 파일로 내보내기|Markdown 파일을 저장했습니다',
    es: 'Copiar|Copiar Markdown|Pegar|Citar|Preguntar /btw|Abrir|Copiar ruta|Mostrar|Copiar|Copiado|Abrir chat lateral|Preguntar /btw sobre seleccion|Preguntar /btw sobre este turno|Citar y preguntar|Planificar seleccion|Ver cambios del turno|Expandir diff en linea|Contraer diff en linea|Abrir en barra lateral|Copiar ruta del archivo|Guardar bloque de codigo|Diff con portapapeles|Copiar imagen|Abrir en visor|Bifurcar conversacion|Bifurcar aqui|Bifurcar en worktree|Bifurcar en nuevo espacio|Generar tarjeta larga|Exportar Markdown|Renombrar sesion|Fijar sesion|Mover a particion|Eliminar sesion|Nueva sesion|Pegar texto plano|Limpiar editor|Comandos|/compact Compactar|/learn Guardar reglas|/grill-me Alinear|/plan Crear plan|Cerrar pestana|Cerrar otras pestanas|Cerrar pestanas a la derecha|Abrir externamente|Cambios|Mas acciones|Hay un borrador; envia o limpia primero|Abre una conversacion primero|No se encontro el editor|Tarjeta para compartir|Elige turnos para exportar una imagen 2x o Markdown|Obsidian Oscuro|Porcelain Claro|Marca de agua Prism|Seleccionar todo|Limpiar|Turno {n}|Usuario|Asistente|Copiar imagen|Guardar PNG|Exportar MD|Imagen copiada al portapapeles|PNG guardado|Markdown exportado|Error al copiar al portapapeles|Selecciona al menos 1 turno|Archivo guardado|Diff: bloque vs portapapeles|Portapapeles vacio o ilegible|Identico al portapapeles|+{a} / -{r}|Cerrar|Cancelar|Copiar seleccion|Cortar|Alternar pantalla completa|Alternar codigo / vista previa|Bifurcar conversacion no disponible aqui|Sin cambios de archivo en este turno|Pantalla completa|Salir de pantalla completa|Ancho completo|Ancho comodo|Abrir indice|Copiar Markdown completo|Copiar codigo|Abrir enlace|Copiar enlace|Abrir en editor|Exportar archivo .md|Archivo Markdown exportado',
    fr: 'Copier|Copier Markdown|Coller|Citer|Demander /btw|Ouvrir|Copier le chemin|Afficher|Copier|Copie|Ouvrir le chat lateral|Demander /btw sur la selection|Demander /btw sur ce tour|Citer et demander|Planifier la selection|Voir les changements du tour|Deplier le diff en ligne|Replier le diff en ligne|Ouvrir dans la barre laterale|Copier le chemin du fichier|Enregistrer le bloc de code|Diff avec presse-papiers|Copier image|Agrandir|Dupliquer la session|Dupliquer ici|Dupliquer en worktree|Dupliquer en nouvel espace|Image longue de partage|Exporter Markdown|Renommer la session|Epingler la session|Deplacer vers partition|Supprimer la session|Nouvelle session|Coller en texte brut|Vider la saisie|Commandes|/compact Compacter|/learn Enregistrer regles|/grill-me Aligner|/plan Planifier|Fermer onglet|Fermer les autres onglets|Fermer onglets a droite|Ouvrir hors appli|Changements|Plus|Brouillon en cours ; envoyez ou effacez|Ouvrez une conversation|Zone de saisie introuvable|Carte de partage|Selectionnez des tours pour exporter en image 2x ou Markdown|Obsidian Sombre|Porcelain Clair|Filigrane Obsidian Prism|Tout cocher|Effacer|Tour {n}|Utilisateur|Assistant|Copier image|Enregistrer PNG|Exporter MD|Image copiee|PNG enregistre|Markdown exporte|Echec du presse-papiers|Selectionnez au moins 1 tour|Fichier enregistre|Diff bloc vs presse-papiers|Presse-papiers vide ou illisible|Identique au presse-papiers|+{a} / -{r}|Fermer|Annuler|Copier la selection|Couper|Plein ecran|Basculer source / apercu|Duplication indisponible ici|Aucun changement de fichier sur ce tour|Plein ecran|Quitter le plein ecran|Pleine largeur|Largeur confortable|Ouvrir le sommaire|Copier tout le Markdown|Copier le code|Ouvrir le lien|Copier le lien|Ouvrir dans editeur|Exporter en .md|Fichier Markdown exporte',
    de: 'Kopieren|Markdown kopieren|Einfuegen|Zitieren|/btw fragen|Oeffnen|Pfad kopieren|Anzeigen|Kopieren|Kopiert|Seitenchat oeffnen|/btw zur Auswahl fragen|/btw zu dieser Runde fragen|Zitieren & fragen|Auswahl planen|Runden-Diff anzeigen|Inline-Diff ausklappen|Inline-Diff einklappen|In Seitenleiste oeffnen|Dateipfad kopieren|Codeblock speichern|Diff mit Zwischenablage|Bild kopieren|Im Viewer oeffnen|Unterhaltung verzweigen|Hier verzweigen|Im Worktree verzweigen|In neuem Workspace verzweigen|Langes Teilungsbild|Markdown exportieren|Sitzung umbenennen|Sitzung anheften|In Partition verschieben|Sitzung loeschen|Neue Sitzung|Nur Text einfuegen|Eingabe leeren|Befehle|/compact Kontext kuerzen|/learn Regeln sichern|/grill-me Abgleichen|/plan Plan erstellen|Tab schliessen|Andere Tabs schliessen|Tabs rechts schliessen|Extern oeffnen|Aenderungen|Mehr|Entwurf vorhanden; erst senden oder leeren|Bitte zuerst Gespraech oeffnen|Eingabefeld nicht gefunden|Gespraechskarte teilen|Runden fuer 2x-Bild oder Markdown auswaehlen|Obsidian Dunkel|Porcelain Hell|Obsidian Prism Wasserzeichen|Alle waehlen|Leeren|Runde {n}|Nutzer|Assistent|Bild kopieren|PNG speichern|MD exportieren|Bild kopiert|PNG gespeichert|Markdown exportiert|Zwischenablage fehlgeschlagen|Mindestens 1 Runde waehlen|Datei gespeichert|Codeblock vs. Zwischenablage|Zwischenablage leer oder unlesbar|Identisch mit Zwischenablage|+{a} / -{r}|Schliessen|Abbrechen|Auswahl kopieren|Ausschneiden|Vollbild umschalten|Quelltext / Vorschau umschalten|Verzweigen hier nicht verfuegbar|Keine Datei-Diffs in dieser Runde|Vollbild|Vollbild beenden|Volle Breite|Lesebreite|Gliederung oeffnen|Vollstaendiges Markdown kopieren|Code kopieren|Link oeffnen|Link kopieren|Im Editor oeffnen|Als .md exportieren|Markdown-Datei exportiert',
    tr: 'Kopyala|Markdown kopyala|Yapistir|Alintila|/btw sor|Ac|Yolu kopyala|Goster|Kopyala|Kopyalandi|Yan sohbeti ac|Secim icin /btw sor|Bu tur icin /btw sor|Alintila ve sor|Secimi planla|Tur degisikliklerini gor|Satir ici diff genislet|Satir ici diff daralt|Kenar cubugunda ac|Dosya yolunu kopyala|Kod blogunu kaydet|Panoyla Diff karsilastir|Gorseli kopyala|Buyuterek ac|Sohbeti dallandir|Burada dallandir|Worktree icinde dallandir|Yeni calisma alaninda dallandir|Paylasim uzun gorseli|Markdown disa aktar|Yeniden adlandir|Sabitle|Bolume tasi|Sohbeti sil|Yeni sohbet|Duz metin yapistir|Girisi temizle|Komutlar|/compact Baglami sikistir|/learn Kurallari kaydet|/grill-me Hizala|/plan Plan olustur|Sekmeyi kapat|Diger sekmeleri kapat|Sagdaki sekmeleri kapat|Disarida ac|Tur farki|Daha fazla|Taslak var; once gonderin veya temizleyin|Once bir sohbet acin|Giris kutusu bulunamadi|Sohbet paylasim karti|2x gorsel veya Markdown icin turlari secin|Obsidian Koyu|Porcelain Acik|Obsidian Prism filigrani|Tumunu sec|Temizle|Tur {n}|Kullanici|Asistan|Gorseli kopyala|PNG kaydet|MD disa aktar|Paylasim gorseli kopyalandi|PNG kaydedildi|Markdown disa aktarildi|Pano yazma hatasi|En az 1 tur secin|Dosya kaydedildi|Kod blogu vs Pano Diff|Pano bos veya okunamiyor|Pano icerigiyle birebir ayni|+{a} / -{r}|Kapat|Iptal|Secimi kopyala|Kes|Tam ekran degistir|Kaynak / onizleme degistir|Sohbet dallandirma burada kullanilamiyor|Bu turda dosya degisikligi yok|Tam ekran|Tam ekrandan cik|Tam genislik|Rahat genislik|Icindekileri ac|Tum Markdown kopyala|Kodu kopyala|Baglantiyi ac|Baglantiyi kopyala|Duzenleyicide ac|.md dosyasi olarak aktar|Markdown dosyasi aktarildi',
    vi: 'Sao chep|Sao chep Markdown|Dan|Trich dan|Hoi /btw|Mo|Sao chep duong dan|Hien thi|Sao chep|Da sao chep|Mo tro chuyen ben|Hoi /btw ve vung chon|Hoi /btw ve luot nay|Trich dan & hoi|Lap ke hoach vung chon|Xem thay doi luot|Mo rong diff tai cho|Thu gon diff tai cho|Mo o thanh ben|Sao chep duong dan tep|Luu khoi ma|So sanh Diff voi khay nho|Sao chep anh|Mo lon anh|Re nhanh hoi thoai|Re nhanh tai cho|Re nhanh trong worktree|Re nhanh o workspace moi|Tao anh dai chia se|Xuat Markdown|Doi ten phien|Ghim phien|Chuyen vao phan vung|Xoa phien|Phien moi|Dan van ban thuan|Xoa o nhap|Lenh nhanh|/compact Nen ngu canh|/learn Luu quy tac|/grill-me Can chinh|/plan Lap ke hoach|Dong tab|Dong tab khac|Dong tab ben phai|Mo ben ngoai|Thay doi|Them|Dang co ban nhap; hay gui hoac xoa truoc|Hay mo mot cuoc tro chuyen|Khong tim thay o nhap|Tao the chia se|Chon cac luot de xuat anh 2x hoac Markdown|Obsidian Toi|Porcelain Sang|Dau mo Obsidian Prism|Chon tat ca|Bo chon|Luot {n}|Nguoi dung|Tro ly|Sao chep anh|Luu PNG|Xuat MD|Da sao chep anh chia se|Da luu anh PNG|Da xuat Markdown|Loi ghi khay nho|Chon it nhat 1 luot|Da luu tep|So sanh khoi ma va khay nho|Khay nho trong hoac khong doc duoc|Giong het khay nho|+{a} / -{r}|Dong|Huy|Sao chep vung chon|Cat|Chuyen toan man hinh|Chuyen ma nguon / xem truoc|Chua ho tro re nhanh tai day|Khong co thay doi tep trong luot nay|Toan man hinh|Thoat toan man hinh|Toan chieu rong|Chieu rong thoai mai|Mo muc luc|Sao chep toan bo Markdown|Sao chep ma|Mo lien ket|Sao chep lien ket|Mo trong trinh sua|Xuat tep .md|Da xuat tep Markdown',
    'pt-BR': 'Copiar|Copiar Markdown|Colar|Citar|Perguntar /btw|Abrir|Copiar caminho|Revelar|Copiar|Copiado|Abrir chat lateral|Perguntar /btw na selecao|Perguntar /btw neste turno|Citar e perguntar|Planejar selecao|Ver mudancas do turno|Expandir diff em linha|Recolher diff em linha|Abrir na barra lateral|Copiar caminho do arquivo|Salvar bloco de codigo|Diff com area de transf.|Copiar imagem|Ampliar imagem|Bifurcar conversa|Bifurcar aqui|Bifurcar em worktree|Bifurcar em novo espaco|Gerar imagem longa|Exportar Markdown|Renomear sessao|Fixar sessao|Mover para particao|Excluir sessao|Nova sessao|Colar texto simples|Limpar caixa|Comandos|/compact Compactar|/learn Salvar regras|/grill-me Alinhar|/plan Criar plano|Fechar aba|Fechar outras abas|Fechar abas a direita|Abrir externamente|Mudancas|Mais|Ha um rascunho; envie ou limpe antes|Abra uma conversa antes|Caixa de entrada nao encontrada|Cartao de compartilhamento|Escolha turnos para gerar imagem 2x ou Markdown|Obsidian Escuro|Porcelain Claro|Marca d agua Prism|Selecionar tudo|Limpar|Turno {n}|Usuario|Assistente|Copiar imagem|Salvar PNG|Exportar MD|Imagem copiada|PNG salvo|Markdown exportado|Falha na area de transf.|Selecione ao menos 1 turno|Arquivo salvo|Diff: bloco vs area de transf.|Area de transf. vazia ou ilegivel|Identico a area de transf.|+{a} / -{r}|Fechar|Cancelar|Copiar selecao|Recortar|Alternar tela cheia|Alternar codigo / visualizacao|Bifurcar conversa indisponivel aqui|Sem mudancas de arquivo neste turno|Tela cheia|Sair da tela cheia|Largura total|Largura confortavel|Abrir sumario|Copiar Markdown completo|Copiar codigo|Abrir link|Copiar link|Abrir no editor|Exportar arquivo .md|Arquivo Markdown exportado',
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

  const api = { SUPPORTED_LOCALES, KEYS, DICT, normalizeLang, resolveLang, t };
  G.__agPrismContextMenuI18n = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismContextMenuI18n = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
