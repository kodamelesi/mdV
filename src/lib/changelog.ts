/**
 * What changed in each MDViewer release, newest first: the text of the
 * "What's new" window. A release adds its entry at the top; a unit test
 * fails when the newest entry is not the version being built.
 *
 * Notes are written in every interface language, so everyone reads them in
 * their own: a release's entry needs all six, with the same items in each
 * (a unit test checks that).
 */

/** The interface languages, as the locale files are named. */
export const NOTE_LANGUAGES = ["en", "tr", "de", "es", "fr", "zh-CN"] as const;
export type NoteLanguage = (typeof NOTE_LANGUAGES)[number];

export interface Release {
  version: string;
  /** Release day, `YYYY-MM-DD`. */
  date: string;
  notes: Record<NoteLanguage, string[]>;
}

export const RELEASES: Release[] = [
  {
    version: "0.13.1",
    date: "2026-12-27",
    notes: {
      en: [
        "Tooltips in the panels and windows show every time too: Files, the outline, the search bar, tasks, the calendar and the rest.",
      ],
      tr: [
        "Panellerdeki ve pencerelerdeki ipuçları da artık her seferinde görünüyor: Dosyalar, başlıklar, arama çubuğu, görevler, takvim ve diğerleri.",
      ],
      de: [
        "Auch die Tooltips in den Bereichen und Fenstern erscheinen jetzt jedes Mal: Dateien, Gliederung, Suchleiste, Aufgaben, Kalender und die übrigen.",
      ],
      es: [
        "Los mensajes de ayuda de los paneles y las ventanas también aparecen siempre: Archivos, el esquema, la barra de búsqueda, las tareas, el calendario y los demás.",
      ],
      fr: [
        "Les infobulles des panneaux et des fenêtres s’affichent aussi à chaque fois : Fichiers, le plan, la barre de recherche, les tâches, le calendrier et les autres.",
      ],
      "zh-CN": [
        "面板和窗口中的提示现在也每次都会显示：文件、大纲、搜索栏、任务、日历等。",
      ],
    },
  },
  {
    version: "0.13.0",
    date: "2026-12-27",
    notes: {
      en: [
        "Tasks (Ctrl+Shift+K): every open - [ ] task of the folder on one page. Ticking one there ticks it in its document.",
        "Daily note calendar: marks the days that have a note, and opens or makes the note of the day you pick.",
        "Two documents side by side: right-click the page or a tab, or use the View menu.",
        "![[Note]] shows a note inside the document, and ![[Note#Heading]] only that part of it.",
        "File menu → Export to Word… writes a .docx file; headings, lists, tables and formulas can be edited in Word.",
        "The editor can check spelling: Settings → Editor (off at first).",
        "Fixed: pictures on your computer were missing from an exported HTML file.",
        "The tooltips of the ribbon, the top bar and the tabs show every time.",
      ],
      tr: [
        "Görevler (Ctrl+Shift+K): klasördeki bütün açık - [ ] görevleri tek sayfada. Orada işaretlediğiniz görev kendi belgesinde de işaretlenir.",
        "Günlük not takvimi: notu olan günleri işaretler, seçtiğiniz günün notunu açar ya da oluşturur.",
        "Yan yana iki belge: sayfaya ya da bir sekmeye sağ tıklayın veya Görünüm menüsünü kullanın.",
        "![[Not]] bir notu belgenin içinde, ![[Not#Başlık]] yalnızca o bölümünü gösterir.",
        "Dosya menüsü → Word’e aktar… belgeyi .docx olarak yazar; başlıklar, listeler, tablolar ve formüller Word’de düzenlenebilir.",
        "Düzenleyicide yazım denetimi: Ayarlar → Düzenleyici (başta kapalı).",
        "Düzeltildi: bilgisayarınızdaki resimler, dışa aktarılan HTML dosyasına girmiyordu.",
        "Sol şerit, üst çubuk ve sekmelerdeki ipuçları artık her seferinde görünüyor.",
      ],
      de: [
        "Aufgaben (Strg+Umschalt+K): alle offenen - [ ]-Aufgaben des Ordners auf einer Seite. Was Sie dort abhaken, wird auch im Dokument abgehakt.",
        "Kalender der Tagesnotizen: markiert die Tage mit einer Notiz und öffnet oder erstellt die Notiz des gewählten Tages.",
        "Zwei Dokumente nebeneinander: Rechtsklick auf die Seite oder einen Tab, oder über das Menü Ansicht.",
        "![[Notiz]] zeigt eine Notiz im Dokument, ![[Notiz#Überschrift]] nur diesen Teil.",
        "Menü Datei → Als Word exportieren… schreibt eine .docx-Datei; Überschriften, Listen, Tabellen und Formeln lassen sich in Word bearbeiten.",
        "Der Editor kann die Rechtschreibung prüfen: Einstellungen → Editor (anfangs aus).",
        "Behoben: Bilder auf Ihrem Computer fehlten in der exportierten HTML-Datei.",
        "Die Tooltips der linken Leiste, der oberen Leiste und der Tabs erscheinen jetzt jedes Mal.",
      ],
      es: [
        "Tareas (Ctrl+Mayús+K): todas las tareas - [ ] pendientes de la carpeta en una página. Al marcar una allí, se marca en su documento.",
        "Calendario de notas diarias: señala los días que tienen nota y abre o crea la del día elegido.",
        "Dos documentos lado a lado: clic derecho en la página o en una pestaña, o desde el menú Ver.",
        "![[Nota]] muestra una nota dentro del documento, y ![[Nota#Título]] solo esa parte.",
        "Menú Archivo → Exportar a Word… escribe un archivo .docx; los títulos, listas, tablas y fórmulas se pueden editar en Word.",
        "El editor puede revisar la ortografía: Configuración → Editor (desactivado al principio).",
        "Corregido: las imágenes de su ordenador faltaban en el archivo HTML exportado.",
        "Los mensajes de ayuda de la franja izquierda, la barra superior y las pestañas aparecen siempre.",
      ],
      fr: [
        "Tâches (Ctrl+Maj+K) : toutes les tâches - [ ] à faire du dossier sur une page. En cocher une la coche dans son document.",
        "Calendrier des notes du jour : signale les jours qui ont une note, et ouvre ou crée celle du jour choisi.",
        "Deux documents côte à côte : clic droit sur la page ou sur un onglet, ou par le menu Affichage.",
        "![[Note]] affiche une note dans le document, et ![[Note#Titre]] seulement cette partie.",
        "Menu Fichier → Exporter vers Word… écrit un fichier .docx ; titres, listes, tableaux et formules restent modifiables dans Word.",
        "L’éditeur peut vérifier l’orthographe : Paramètres → Éditeur (désactivé au départ).",
        "Corrigé : les images de votre ordinateur manquaient dans le fichier HTML exporté.",
        "Les infobulles du ruban, de la barre du haut et des onglets s’affichent à chaque fois.",
      ],
      "zh-CN": [
        "任务（Ctrl+Shift+K）：在一页中列出文件夹里所有未完成的 - [ ] 任务。在那里勾选，对应文档中也会勾选。",
        "每日笔记日历：标出有笔记的日期，并打开或新建所选日期的笔记。",
        "并排显示两个文档：右键单击页面或标签页，或使用视图菜单。",
        "![[笔记]] 在文档中显示该笔记，![[笔记#标题]] 只显示该部分。",
        "文件菜单 → 导出为 Word… 生成 .docx 文件；标题、列表、表格和公式可在 Word 中编辑。",
        "编辑器可以检查拼写：设置 → 编辑器（默认关闭）。",
        "已修复：导出的 HTML 文件中缺少您电脑上的图片。",
        "左侧功能条、顶部栏和标签页的提示现在每次都会显示。",
      ],
    },
  },
  {
    version: "0.12.0",
    date: "2026-12-27",
    notes: {
      en: [
        "Version history: each save keeps the text it replaces. File menu → Version History shows what going back would change, and restores the version you choose. The versions stay on your computer.",
        "In the editor, [[ offers the documents of the folder and # its tags.",
        "Resting the pointer on a colour code such as #1A1B26 in the preview shows the colour.",
      ],
      tr: [
        "Sürüm geçmişi: her kayıtta belgenin önceki hali saklanır. Dosya menüsü → Sürüm Geçmişi, dönünce neyin değişeceğini gösterir ve seçtiğiniz sürüme döndürür. Sürümler bilgisayarınızda kalır.",
        "Düzenleyicide [[ yazınca klasördeki belgeler, # yazınca etiketler önerilir.",
        "Önizlemede #1A1B26 gibi bir renk kodunun üzerine gelince renk görünür.",
      ],
      de: [
        "Versionsverlauf: Jedes Speichern behält den Text, den es ersetzt. Menü Datei → Versionsverlauf zeigt, was sich beim Zurückgehen ändert, und stellt die gewählte Version wieder her. Die Versionen bleiben auf Ihrem Computer.",
        "Im Editor schlägt [[ die Dokumente des Ordners vor und # seine Tags.",
        "Zeigt die Maus in der Vorschau auf einen Farbcode wie #1A1B26, erscheint die Farbe.",
      ],
      es: [
        "Historial de versiones: cada guardado conserva el texto que reemplaza. Menú Archivo → Historial de versiones muestra qué cambiaría al volver y restaura la versión elegida. Las versiones se quedan en su ordenador.",
        "En el editor, [[ sugiere los documentos de la carpeta y # sus etiquetas.",
        "Al pasar el puntero sobre un código de color como #1A1B26 en la vista previa, se muestra el color.",
      ],
      fr: [
        "Historique des versions : chaque enregistrement conserve le texte qu’il remplace. Menu Fichier → Historique des versions montre ce qu’un retour changerait et rétablit la version choisie. Les versions restent sur votre ordinateur.",
        "Dans l’éditeur, [[ propose les documents du dossier et # ses étiquettes.",
        "Dans l’aperçu, passer le pointeur sur un code de couleur comme #1A1B26 affiche la couleur.",
      ],
      "zh-CN": [
        "版本历史：每次保存都会保留被替换的文本。文件菜单 → 版本历史会显示恢复后的变化，并恢复到所选版本。这些版本只保存在您的电脑上。",
        "在编辑器中，输入 [[ 会提示文件夹中的文档，输入 # 会提示标签。",
        "在预览中将指针停在 #1A1B26 这样的颜色代码上，即可看到该颜色。",
      ],
    },
  },
  {
    version: "0.11.5",
    date: "2026-12-26",
    notes: {
      en: [
        "Tabs are in the top row of the window, as its title bar. The open tab runs into the toolbar under it, and tabs slide over when one closes or opens.",
        "A ribbon down the left edge: Files, search in folder, document graph, tags, daily note and settings, one click each.",
        "Windows: the main menu opens from the logo, and no longer scrolls.",
        "The document graph opens in a tab instead of a window on top, so you can leave it open and come back to it.",
      ],
      tr: [
        "Sekmeler pencerenin en üst satırında, başlık çubuğunun yerinde. Açık sekme altındaki araç çubuğuyla tek parça görünür; bir sekme kapanınca ya da açılınca diğerleri yumuşakça kayar.",
        "Sol kenarda bir şerit: Dosyalar, klasörde arama, belge ağı, etiketler, günlük not ve ayarlar tek tıkla.",
        "Windows: ana menü logodan açılıyor ve artık kaydırma çubuğu çıkmıyor.",
        "Belge ağı üstte açılan bir pencere yerine sekmede açılıyor; açık bırakıp sonra dönebilirsiniz.",
      ],
      de: [
        "Die Tabs stehen in der obersten Zeile des Fensters, als Titelleiste. Der geöffnete Tab geht in die Symbolleiste darunter über, und die Tabs gleiten nach, wenn einer geschlossen oder geöffnet wird.",
        "Eine Leiste am linken Rand: Dateien, Suche im Ordner, Dokumentgraph, Tags, Tagesnotiz und Einstellungen, je ein Klick.",
        "Windows: Das Hauptmenü öffnet sich über das Logo und muss nicht mehr gescrollt werden.",
        "Der Dokumentgraph öffnet sich in einem Tab statt in einem Fenster darüber; er kann offen bleiben, und Sie kehren später zurück.",
      ],
      es: [
        "Las pestañas están en la fila superior de la ventana, como barra de título. La pestaña abierta se une a la barra de herramientas de debajo, y las pestañas se deslizan cuando una se cierra o se abre.",
        "Una franja en el borde izquierdo: Archivos, buscar en la carpeta, grafo de documentos, etiquetas, nota diaria y ajustes, a un clic.",
        "Windows: el menú principal se abre desde el logotipo y ya no tiene barra de desplazamiento.",
        "El grafo de documentos se abre en una pestaña en lugar de una ventana encima; puede dejarlo abierto y volver después.",
      ],
      fr: [
        "Les onglets sont dans la première ligne de la fenêtre, à la place de la barre de titre. L’onglet ouvert se prolonge dans la barre d’outils en dessous, et les onglets glissent quand l’un d’eux se ferme ou s’ouvre.",
        "Un ruban le long du bord gauche : Fichiers, recherche dans le dossier, graphe des documents, étiquettes, note du jour et réglages, en un clic.",
        "Windows : le menu principal s’ouvre depuis le logo et ne défile plus.",
        "Le graphe des documents s’ouvre dans un onglet au lieu d’une fenêtre par-dessus ; vous pouvez le laisser ouvert et y revenir.",
      ],
      "zh-CN": [
        "标签页位于窗口最上面一行，取代标题栏。当前标签页与下方的工具栏连成一体；关闭或打开标签页时，其余标签页会平滑滑动。",
        "左侧边缘新增功能条：文件、在文件夹中搜索、文档关系图、标签、每日笔记和设置，一键直达。",
        "Windows：主菜单从徽标打开，并且不再出现滚动条。",
        "文档关系图在标签页中打开，而不是弹出窗口；可以让它一直开着，稍后再回来。",
      ],
    },
  },
  {
    version: "0.11.4",
    date: "2026-12-21",
    notes: {
      en: [
        "Linux: the AppImage starts on recent systems (Ubuntu 26.04, Fedora 44 and others with a newer Mesa). It used to open an empty window there.",
        "Linux: AppImage managers such as AppManager and AppImageUpdate find new versions and download only the changed parts. MDViewer now has a place in the application menus.",
      ],
      tr: [
        "Linux: AppImage yeni sistemlerde (Ubuntu 26.04, Fedora 44 ve daha yeni Mesa kullanan diğerleri) açılıyor. Buralarda pencere boş geliyordu.",
        "Linux: AppManager ve AppImageUpdate gibi AppImage yöneticileri yeni sürümleri buluyor ve yalnızca değişen parçaları indiriyor. MDViewer artık uygulama menülerinde bir kategoride görünüyor.",
      ],
      de: [
        "Linux: Das AppImage startet auf aktuellen Systemen (Ubuntu 26.04, Fedora 44 und andere mit neuerem Mesa). Dort öffnete sich bisher ein leeres Fenster.",
        "Linux: AppImage-Verwaltungen wie AppManager und AppImageUpdate finden neue Versionen und laden nur die geänderten Teile. MDViewer hat jetzt einen Platz in den Anwendungsmenüs.",
      ],
      es: [
        "Linux: el AppImage se inicia en sistemas recientes (Ubuntu 26.04, Fedora 44 y otros con un Mesa más nuevo). Antes abría una ventana vacía.",
        "Linux: los gestores de AppImage como AppManager y AppImageUpdate encuentran las versiones nuevas y descargan solo las partes que cambian. MDViewer ya tiene su sitio en los menús de aplicaciones.",
      ],
      fr: [
        "Linux : l’AppImage démarre sur les systèmes récents (Ubuntu 26.04, Fedora 44 et d’autres avec un Mesa plus récent). Elle y ouvrait une fenêtre vide.",
        "Linux : les gestionnaires d’AppImage comme AppManager et AppImageUpdate trouvent les nouvelles versions et ne téléchargent que les parties modifiées. MDViewer a désormais sa place dans les menus d’applications.",
      ],
      "zh-CN": [
        "Linux：AppImage 可在较新的系统上启动（Ubuntu 26.04、Fedora 44 以及其他使用较新 Mesa 的系统）。此前在这些系统上只显示空白窗口。",
        "Linux：AppManager、AppImageUpdate 等 AppImage 管理器可以发现新版本，并且只下载有变化的部分。MDViewer 现在会出现在应用程序菜单的分类中。",
      ],
    },
  },
  {
    version: "0.11.3",
    date: "2026-12-20",
    notes: {
      en: [
        "Search in the headings: the outline panel has a search box. The list narrows as you type, Enter goes to the first match and Esc empties the box.",
      ],
      tr: [
        "Başlıklarda arama: Başlıklar panelinde bir arama kutusu var. Yazdıkça liste daralır, Enter ilk eşleşen başlığa gider, Esc kutuyu boşaltır.",
      ],
      de: [
        "Suche in den Überschriften: Die Gliederung hat ein Suchfeld. Die Liste wird beim Tippen kürzer, die Eingabetaste springt zum ersten Treffer und Esc leert das Feld.",
      ],
      es: [
        "Búsqueda en los títulos: el panel de esquema tiene un cuadro de búsqueda. La lista se reduce al escribir, Intro va a la primera coincidencia y Esc vacía el cuadro.",
      ],
      fr: [
        "Recherche dans les titres : le panneau du plan a un champ de recherche. La liste se réduit pendant la saisie, Entrée va au premier résultat et Échap vide le champ.",
      ],
      "zh-CN": [
        "搜索标题：大纲面板新增搜索框。输入时列表随之缩小，按 Enter 跳到第一个匹配项，按 Esc 清空搜索框。",
      ],
    },
  },
  {
    version: "0.11.2",
    date: "2026-12-20",
    notes: {
      en: [
        "Open folder: a new command in the File menu and a button on the start page. It shows a folder in Files, with no document open as well.",
        "With no document open, Files starts right under the toolbar and leaves no gap.",
      ],
      tr: [
        "Klasör aç: Dosya menüsünde yeni bir komut ve başlangıç sayfasında bir düğme. Bir klasörü Dosyalar panelinde gösterir; hiç belge açık değilken de çalışır.",
        "Belge açık değilken Dosyalar paneli araç çubuğunun hemen altından başlar, boşluk bırakmaz.",
      ],
      de: [
        "Ordner öffnen: ein neuer Befehl im Menü „Datei“ und eine Schaltfläche auf der Startseite. Er zeigt einen Ordner unter „Dateien“ an, auch wenn kein Dokument geöffnet ist.",
        "Ohne geöffnetes Dokument beginnt „Dateien“ direkt unter der Symbolleiste und lässt keine Lücke.",
      ],
      es: [
        "Abrir carpeta: un comando nuevo en el menú Archivo y un botón en la página de inicio. Muestra una carpeta en Archivos, también sin ningún documento abierto.",
        "Sin ningún documento abierto, Archivos empieza justo debajo de la barra de herramientas y no deja hueco.",
      ],
      fr: [
        "Ouvrir un dossier : une nouvelle commande dans le menu Fichier et un bouton sur la page d’accueil. Elle affiche un dossier dans Fichiers, même sans document ouvert.",
        "Sans document ouvert, Fichiers commence juste sous la barre d’outils et ne laisse pas de vide.",
      ],
      "zh-CN": [
        "打开文件夹：“文件”菜单中的新命令，起始页上也有相应按钮。它在“文件”面板中显示文件夹，未打开任何文档时同样可用。",
        "未打开文档时，“文件”面板紧贴工具栏下方，不再留出空隙。",
      ],
    },
  },
  {
    version: "0.11.1",
    date: "2026-12-20",
    notes: {
      en: [
        "Documents open from GitLab and Bitbucket addresses again; before, only GitHub and Gist addresses worked.",
      ],
      tr: [
        "GitLab ve Bitbucket adreslerinden belge yeniden açılıyor; önceden yalnızca GitHub ve Gist adresleri çalışıyordu.",
      ],
      de: [
        "Dokumente lassen sich wieder über GitLab- und Bitbucket-Adressen öffnen; zuvor funktionierten nur GitHub- und Gist-Adressen.",
      ],
      es: [
        "Los documentos vuelven a abrirse desde direcciones de GitLab y Bitbucket; antes solo funcionaban las de GitHub y Gist.",
      ],
      fr: [
        "Les documents s’ouvrent de nouveau depuis les adresses GitLab et Bitbucket ; auparavant, seules celles de GitHub et Gist fonctionnaient.",
      ],
      "zh-CN": [
        "可以再次从 GitLab 和 Bitbucket 地址打开文档；此前只有 GitHub 和 Gist 地址可用。",
      ],
    },
  },
  {
    version: "0.11.0",
    date: "2026-12-20",
    notes: {
      en: [
        "MDViewer now runs on Linux too: an AppImage and a .deb, for x86-64.",
        "Command palette (Ctrl+Shift+P): find and run any command by typing.",
        "Go to File (Ctrl+G) opens a document of the folder from a few letters of its name.",
        "Callouts: Obsidian blocks such as > [!note], > [!tip] and > [!warning] are drawn as coloured boxes.",
        "Rename (F2) gives the document a new name and updates the links to it in the folder.",
        "Search in Folder can now replace: every match in every document, after asking.",
        "Daily Note (Ctrl+Shift+D) opens today’s note, and New from Template (Ctrl+Shift+N) starts a document from your Templates folder.",
        "Tags (Ctrl+Shift+L) lists the folder’s tags and the documents that carry each.",
        "Tables in the editor: Tab and Shift+Tab move between cells, Enter goes down a row, and the columns line up by themselves. Table commands are in the command palette.",
        "Save automatically: turn it on in Settings, under Editor.",
        "Unsaved text comes back after a crash or a power cut.",
        "Fixes: a colour code such as #fff is no longer a tag, diagrams print light in the dark theme, and the cursor stays in place when a window closes.",
      ],
      tr: [
        "MDViewer artık Linux’ta da çalışıyor: x86-64 için AppImage ve .deb.",
        "Komut paleti (Ctrl+Shift+P): her komutu yazarak bulun ve çalıştırın.",
        "Dosyaya Git (Ctrl+G) klasördeki bir belgeyi adının birkaç harfiyle açar.",
        "Uyarı kutuları: > [!note], > [!tip], > [!warning] gibi Obsidian blokları renkli kutu olarak çizilir.",
        "Yeniden Adlandır (F2) belgeye yeni ad verir ve klasörde ona giden bağlantıları günceller.",
        "Klasörde Ara artık değiştirebiliyor: bütün belgelerdeki her eşleşmeyi, önce sorarak.",
        "Günlük Not (Ctrl+Shift+D) bugünün notunu açar; Şablondan Yeni Belge (Ctrl+Shift+N) Templates klasörünüzdeki bir belgeden başlar.",
        "Etiketler (Ctrl+Shift+L) klasördeki etiketleri ve her birini taşıyan belgeleri listeler.",
        "Düzenleyicide tablolar: Tab ve Shift+Tab hücreler arasında gezer, Enter alt satıra iner, sütunlar kendiliğinden hizalanır. Tablo komutları komut paletindedir.",
        "Otomatik kaydetme: Ayarlar’da, Düzenleyici bölümünden açın.",
        "Kaydedilmemiş metin bir çökmeden ya da elektrik kesintisinden sonra geri gelir.",
        "Düzeltmeler: #fff gibi renk kodları artık etiket sayılmıyor, koyu temada diyagramlar açık renkte yazdırılıyor, bir pencere kapanınca imleç yerinde kalıyor.",
      ],
      de: [
        "MDViewer läuft jetzt auch unter Linux: als AppImage und .deb für x86-64.",
        "Befehlspalette (Strg+Umschalt+P): jeden Befehl durch Tippen finden und ausführen.",
        "„Gehe zu Datei“ (Strg+G) öffnet ein Dokument des Ordners nach wenigen Buchstaben seines Namens.",
        "Hinweiskästen: Obsidian-Blöcke wie > [!note], > [!tip] und > [!warning] werden als farbige Kästen dargestellt.",
        "„Umbenennen“ (F2) gibt dem Dokument einen neuen Namen und aktualisiert die Links darauf im Ordner.",
        "„Im Ordner suchen“ kann jetzt ersetzen: jeden Treffer in jedem Dokument, nach Rückfrage.",
        "„Tagesnotiz“ (Strg+Umschalt+D) öffnet die Notiz von heute, „Neu aus Vorlage“ (Strg+Umschalt+N) beginnt ein Dokument aus Ihrem Ordner Templates.",
        "„Tags“ (Strg+Umschalt+L) listet die Tags des Ordners und die Dokumente dazu auf.",
        "Tabellen im Editor: Tab und Umschalt+Tab wechseln die Zelle, die Eingabetaste geht eine Zeile tiefer, und die Spalten richten sich von selbst aus. Tabellenbefehle stehen in der Befehlspalette.",
        "Automatisch speichern: in den Einstellungen unter „Editor“ einschalten.",
        "Nicht gespeicherter Text kommt nach einem Absturz oder Stromausfall zurück.",
        "Korrekturen: Ein Farbcode wie #fff ist kein Tag mehr, Diagramme werden im dunklen Design hell gedruckt, und der Cursor bleibt an seiner Stelle, wenn ein Fenster schließt.",
      ],
      es: [
        "MDViewer ya funciona también en Linux: un AppImage y un .deb, para x86-64.",
        "Paleta de comandos (Ctrl+Mayús+P): encuentre y ejecute cualquier comando escribiendo.",
        "Ir al archivo (Ctrl+G) abre un documento de la carpeta con unas letras de su nombre.",
        "Avisos: los bloques de Obsidian como > [!note], > [!tip] y > [!warning] se dibujan como cuadros de color.",
        "Cambiar nombre (F2) da un nombre nuevo al documento y actualiza los enlaces a él en la carpeta.",
        "Buscar en la carpeta ahora puede reemplazar: cada coincidencia de cada documento, tras preguntar.",
        "Nota diaria (Ctrl+Mayús+D) abre la nota de hoy, y Nuevo desde plantilla (Ctrl+Mayús+N) empieza un documento a partir de su carpeta Templates.",
        "Etiquetas (Ctrl+Mayús+L) muestra las etiquetas de la carpeta y los documentos que llevan cada una.",
        "Tablas en el editor: Tab y Mayús+Tab pasan de una celda a otra, Intro baja una fila y las columnas se alinean solas. Los comandos de tabla están en la paleta de comandos.",
        "Guardar automáticamente: actívelo en Ajustes, en Editor.",
        "El texto sin guardar vuelve después de un fallo o un corte de luz.",
        "Correcciones: un código de color como #fff ya no es una etiqueta, los diagramas se imprimen en claro con el tema oscuro y el cursor se queda en su sitio al cerrarse una ventana.",
      ],
      fr: [
        "MDViewer fonctionne désormais aussi sous Linux : un AppImage et un .deb, pour x86-64.",
        "Palette de commandes (Ctrl+Maj+P) : trouvez et lancez n’importe quelle commande en tapant.",
        "Aller au fichier (Ctrl+G) ouvre un document du dossier à partir de quelques lettres de son nom.",
        "Encadrés : les blocs Obsidian comme > [!note], > [!tip] et > [!warning] sont dessinés en boîtes de couleur.",
        "Renommer (F2) donne un nouveau nom au document et met à jour les liens vers lui dans le dossier.",
        "Rechercher dans le dossier sait maintenant remplacer : chaque occurrence de chaque document, après confirmation.",
        "Note du jour (Ctrl+Maj+D) ouvre la note d’aujourd’hui, et Nouveau depuis un modèle (Ctrl+Maj+N) commence un document à partir de votre dossier Templates.",
        "Étiquettes (Ctrl+Maj+L) liste les étiquettes du dossier et les documents qui portent chacune.",
        "Tableaux dans l’éditeur : Tab et Maj+Tab passent d’une cellule à l’autre, Entrée descend d’une ligne et les colonnes s’alignent toutes seules. Les commandes de tableau sont dans la palette de commandes.",
        "Enregistrement automatique : activez-le dans les Réglages, sous Éditeur.",
        "Le texte non enregistré revient après un plantage ou une coupure de courant.",
        "Corrections : un code couleur comme #fff n’est plus une étiquette, les diagrammes s’impriment en clair avec le thème sombre et le curseur reste à sa place quand une fenêtre se ferme.",
      ],
      "zh-CN": [
        "MDViewer 现在也可在 Linux 上运行：提供 x86-64 的 AppImage 和 .deb。",
        "命令面板（Ctrl+Shift+P）：输入文字即可查找并运行任何命令。",
        "转到文件（Ctrl+G）：输入名称中的几个字母即可打开文件夹中的文档。",
        "提示框：> [!note]、> [!tip]、> [!warning] 等 Obsidian 块显示为彩色框。",
        "重命名（F2）为文档改名，并更新文件夹中指向它的链接。",
        "“在文件夹中搜索”现在可以替换：确认后替换所有文档中的每一处匹配。",
        "每日笔记（Ctrl+Shift+D）打开今天的笔记；从模板新建（Ctrl+Shift+N）从 Templates 文件夹中的文档开始。",
        "标签（Ctrl+Shift+L）列出文件夹中的标签以及带有各标签的文档。",
        "编辑器中的表格：Tab 和 Shift+Tab 在单元格间移动，Enter 下移一行，各列自动对齐。表格命令位于命令面板中。",
        "自动保存：在“设置”的“编辑器”中开启。",
        "未保存的文本在崩溃或断电后会恢复。",
        "修复：#fff 之类的颜色代码不再被当作标签，深色主题下图表以浅色打印，窗口关闭后光标保持原位。",
      ],
    },
  },
  {
    version: "0.10.0",
    date: "2026-12-20",
    notes: {
      en: [
        "MDViewer now runs on macOS, on Apple Silicon and Intel. There the whole menu is in the menu bar at the top of the screen.",
        "Keyboard Shortcuts window (F1, or Help in the menu): see every shortcut in the app and change any of them.",
        "Backlinks: the Outline panel lists the documents that link to the open one.",
        "Search in Folder (Ctrl+Shift+H) searches every document in the folder and opens a result at its line.",
        "Clicking a task’s checkbox in the preview ticks it in the file.",
        "Tags: #tag and tags: in the front matter are clickable and search the folder; the document graph can be filtered by tag.",
        "An image pasted into the editor is saved to an images folder beside the document and linked.",
        "A Mermaid diagram opens in a viewer that zooms and pans, and can be saved as SVG or PNG.",
        "Export as HTML (Ctrl+Shift+E) writes the document, with its images and styles, to a single file.",
        "Hovering a link to another document shows a preview of it.",
        "Print margins can be chosen in Settings, under Reading.",
        "Documents in WSL folders reload by themselves when they change.",
        "These notes are now written in every interface language.",
      ],
      tr: [
        "MDViewer artık macOS’te de çalışıyor; Apple Silicon ve Intel’de. Orada menünün tamamı ekranın üstündeki menü çubuğundadır.",
        "Kısayollar penceresi (F1 ya da menüde Yardım): uygulamadaki bütün kısayolları görün ve istediğinizi değiştirin.",
        "Geri bağlantılar: Başlıklar paneli, açık belgeye bağlantı veren belgeleri listeler.",
        "Klasörde Ara (Ctrl+Shift+H) klasördeki bütün belgelerde arar ve sonucu bulunduğu satırda açar.",
        "Önizlemede bir görevin onay kutusuna tıklamak onu dosyada işaretler.",
        "Etiketler: #etiket ve ön bilgideki tags: tıklanabilir ve klasörde arar; belge ağı etikete göre süzülebilir.",
        "Düzenleyiciye yapıştırılan resim, belgenin yanındaki images klasörüne kaydedilir ve bağlantısı eklenir.",
        "Mermaid diyagramı büyütülüp kaydırılabilen bir pencerede açılır; SVG ya da PNG olarak kaydedilebilir.",
        "HTML olarak dışa aktar (Ctrl+Shift+E) belgeyi resimleri ve stilleriyle tek bir dosyaya yazar.",
        "Başka bir belgeye giden bağlantının üzerinde durunca o belgenin önizlemesi görünür.",
        "Yazdırma kenar boşlukları Ayarlar’da, Okuma bölümünden seçilebilir.",
        "WSL klasörlerindeki belgeler değişince kendiliğinden yenilenir.",
        "Bu notlar artık bütün arayüz dillerinde yazılıyor.",
      ],
      de: [
        "MDViewer läuft jetzt auch unter macOS, auf Apple Silicon und Intel. Dort steht das gesamte Menü in der Menüleiste am oberen Bildschirmrand.",
        "Fenster „Tastenkürzel“ (F1 oder im Menü unter Hilfe): alle Tastenkürzel der App ansehen und jedes davon ändern.",
        "Rückverweise: Die Gliederung listet die Dokumente auf, die auf das geöffnete verweisen.",
        "„Im Ordner suchen“ (Strg+Umschalt+H) durchsucht alle Dokumente des Ordners und öffnet einen Treffer an seiner Zeile.",
        "Ein Klick auf das Kästchen einer Aufgabe in der Vorschau hakt sie in der Datei ab.",
        "Tags: #tag und tags: in den Metadaten sind anklickbar und durchsuchen den Ordner; das Dokumentnetz lässt sich nach Tag filtern.",
        "Ein in den Editor eingefügtes Bild wird im Ordner images neben dem Dokument gespeichert und verlinkt.",
        "Ein Mermaid-Diagramm öffnet sich in einer Ansicht zum Zoomen und Verschieben und lässt sich als SVG oder PNG speichern.",
        "„Als HTML exportieren“ (Strg+Umschalt+E) schreibt das Dokument samt Bildern und Stilen in eine einzige Datei.",
        "Beim Überfahren eines Links zu einem anderen Dokument erscheint dessen Vorschau.",
        "Die Druckränder lassen sich in den Einstellungen unter „Lesen“ wählen.",
        "Dokumente in WSL-Ordnern werden bei Änderungen von selbst neu geladen.",
        "Diese Hinweise gibt es jetzt in jeder Sprache der Oberfläche.",
      ],
      es: [
        "MDViewer ya funciona en macOS, en Apple Silicon e Intel. Allí todo el menú está en la barra de menús de la parte superior de la pantalla.",
        "Ventana de atajos de teclado (F1, o Ayuda en el menú): vea todos los atajos de la aplicación y cambie cualquiera de ellos.",
        "Enlaces entrantes: el panel de esquema muestra los documentos que enlazan al que está abierto.",
        "Buscar en la carpeta (Ctrl+Mayús+H) busca en todos los documentos de la carpeta y abre el resultado en su línea.",
        "Al hacer clic en la casilla de una tarea en la vista previa, se marca en el archivo.",
        "Etiquetas: #etiqueta y tags: en los metadatos se pueden pulsar y buscan en la carpeta; el grafo de documentos se puede filtrar por etiqueta.",
        "Una imagen pegada en el editor se guarda en una carpeta images junto al documento y se enlaza.",
        "Un diagrama de Mermaid se abre en un visor con zoom y desplazamiento, y se puede guardar como SVG o PNG.",
        "Exportar como HTML (Ctrl+Mayús+E) escribe el documento, con sus imágenes y estilos, en un solo archivo.",
        "Al pasar el cursor sobre un enlace a otro documento se muestra una vista previa.",
        "Los márgenes de impresión se pueden elegir en Ajustes, en Lectura.",
        "Los documentos de carpetas WSL se recargan solos cuando cambian.",
        "Estas notas se escriben ahora en todos los idiomas de la interfaz.",
      ],
      fr: [
        "MDViewer fonctionne désormais sur macOS, sur Apple Silicon et Intel. Tout le menu s’y trouve dans la barre des menus, en haut de l’écran.",
        "Fenêtre Raccourcis clavier (F1, ou Aide dans le menu) : voyez tous les raccourcis de l’application et modifiez ceux que vous voulez.",
        "Liens entrants : le panneau Plan liste les documents qui pointent vers celui qui est ouvert.",
        "Rechercher dans le dossier (Ctrl+Maj+H) cherche dans tous les documents du dossier et ouvre un résultat à sa ligne.",
        "Cliquer sur la case d’une tâche dans l’aperçu la coche dans le fichier.",
        "Étiquettes : #étiquette et tags: dans l’en-tête sont cliquables et lancent une recherche dans le dossier ; le graphe des documents peut être filtré par étiquette.",
        "Une image collée dans l’éditeur est enregistrée dans un dossier images à côté du document, et liée.",
        "Un diagramme Mermaid s’ouvre dans une visionneuse avec zoom et déplacement, et peut être enregistré en SVG ou PNG.",
        "Exporter en HTML (Ctrl+Maj+E) écrit le document, avec ses images et ses styles, dans un seul fichier.",
        "Le survol d’un lien vers un autre document en affiche un aperçu.",
        "Les marges d’impression se choisissent dans les Réglages, sous Lecture.",
        "Les documents des dossiers WSL se rechargent d’eux-mêmes quand ils changent.",
        "Ces notes sont désormais rédigées dans toutes les langues de l’interface.",
      ],
      "zh-CN": [
        "MDViewer 现已支持 macOS，适用于 Apple 芯片和 Intel。在 macOS 上，全部菜单都位于屏幕顶部的菜单栏中。",
        "快捷键窗口（F1，或菜单中的“帮助”）：查看应用中的所有快捷键，并可修改其中任何一个。",
        "反向链接：大纲面板会列出链接到当前文档的其他文档。",
        "在文件夹中搜索（Ctrl+Shift+H）会搜索文件夹中的所有文档，并在结果所在行打开。",
        "在预览中点击任务的复选框，会在文件中勾选它。",
        "标签：#标签 和前置元数据中的 tags: 可以点击，并在文件夹中搜索；文档关系图可按标签筛选。",
        "粘贴到编辑器中的图片会保存到文档旁的 images 文件夹并插入链接。",
        "Mermaid 图表可在支持缩放和平移的查看器中打开，并可保存为 SVG 或 PNG。",
        "导出为 HTML（Ctrl+Shift+E）会将文档连同图片和样式写入单个文件。",
        "将鼠标悬停在指向其他文档的链接上，会显示该文档的预览。",
        "可在“设置”的“阅读”中选择打印页边距。",
        "WSL 文件夹中的文档发生更改时会自动重新加载。",
        "这些说明现在以所有界面语言提供。",
      ],
    },
  },
  {
    version: "0.9.2",
    date: "2026-12-20",
    notes: {
      en: [
        "The folder of the first document opened is no longer locked while the app runs: it can be renamed or deleted once its documents are closed.",
        "Collapsible sections written with <details> and <summary> work as on GitHub, also nested and with <details open>.",
        "- [>] is drawn as a task under way: a half-filled box between the checked and the empty one.",
        "In the dark theme the tick of a checked task is dark, so it shows on the light green box.",
      ],
      tr: [
        "İlk açılan belgenin klasörü artık uygulama çalışırken kilitli kalmıyor: belgeleri kapatıldıktan sonra yeniden adlandırılabilir ya da silinebilir.",
        "<details> ve <summary> ile yazılan açılır bölümler GitHub’daki gibi çalışır; iç içe ve <details open> biçiminde de.",
        "- [>] süren bir görev olarak çizilir: işaretli ve boş kutunun arasında yarısı dolu bir kutu.",
        "Koyu temada işaretli görevin onay işareti koyu renkte; açık yeşil kutunun üstünde görünür.",
      ],
      de: [
        "Der Ordner des zuerst geöffneten Dokuments bleibt nicht mehr gesperrt, solange die App läuft: Er lässt sich umbenennen oder löschen, sobald seine Dokumente geschlossen sind.",
        "Aufklappbare Abschnitte mit <details> und <summary> funktionieren wie auf GitHub, auch verschachtelt und mit <details open>.",
        "- [>] wird als laufende Aufgabe gezeichnet: ein halb gefülltes Kästchen zwischen dem abgehakten und dem leeren.",
        "Im dunklen Design ist der Haken einer erledigten Aufgabe dunkel, damit er auf dem hellgrünen Kästchen zu sehen ist.",
      ],
      es: [
        "La carpeta del primer documento abierto ya no queda bloqueada mientras la aplicación está en marcha: se puede renombrar o eliminar una vez cerrados sus documentos.",
        "Las secciones plegables escritas con <details> y <summary> funcionan como en GitHub, también anidadas y con <details open>.",
        "- [>] se dibuja como una tarea en curso: una casilla medio llena, entre la marcada y la vacía.",
        "En el tema oscuro, la marca de una tarea completada es oscura, para que se vea sobre la casilla verde claro.",
      ],
      fr: [
        "Le dossier du premier document ouvert n’est plus verrouillé pendant que l’application tourne : il peut être renommé ou supprimé une fois ses documents fermés.",
        "Les sections repliables écrites avec <details> et <summary> fonctionnent comme sur GitHub, y compris imbriquées et avec <details open>.",
        "- [>] est dessiné comme une tâche en cours : une case à moitié remplie, entre la case cochée et la case vide.",
        "Dans le thème sombre, la coche d’une tâche terminée est foncée, pour rester visible sur la case vert clair.",
      ],
      "zh-CN": [
        "应用运行时不再锁定第一个打开的文档所在的文件夹：关闭其中的文档后，即可重命名或删除该文件夹。",
        "用 <details> 和 <summary> 编写的可折叠区块与 GitHub 上的表现一致，也支持嵌套和 <details open>。",
        "- [>] 显示为进行中的任务：介于已勾选和未勾选之间的半填充方框。",
        "在深色主题中，已完成任务的对勾为深色，在浅绿色方框上清晰可见。",
      ],
    },
  },
  {
    version: "0.9.1",
    date: "2026-12-20",
    notes: {
      en: [
        "The update notice is easy to see: a larger card at the bottom right with readable buttons. In the dark theme the “Update now” button had white text on light green.",
        "The update bar on the home tab has the same fix and larger text.",
      ],
      tr: [
        "Güncelleme bildirimi artık kolay görülüyor: sağ altta daha büyük bir kart ve okunur düğmeler. Koyu temada “Şimdi güncelle” düğmesi açık yeşil üstüne beyaz yazıyordu.",
        "Ana sayfadaki güncelleme şeridinde de aynı düzeltme yapıldı, yazılar büyütüldü.",
      ],
      de: [
        "Der Update-Hinweis ist gut zu sehen: eine größere Karte unten rechts mit lesbaren Schaltflächen. Im dunklen Design hatte die Schaltfläche „Jetzt aktualisieren“ weiße Schrift auf Hellgrün.",
        "Die Update-Leiste auf der Startseite hat dieselbe Korrektur und größere Schrift erhalten.",
      ],
      es: [
        "El aviso de actualización se ve con facilidad: una tarjeta más grande abajo a la derecha, con botones legibles. En el tema oscuro, el botón «Actualizar ahora» tenía texto blanco sobre verde claro.",
        "La barra de actualización de la pestaña de inicio tiene la misma corrección y un texto más grande.",
      ],
      fr: [
        "L’avis de mise à jour se voit facilement : une carte plus grande en bas à droite, avec des boutons lisibles. Dans le thème sombre, le bouton « Mettre à jour maintenant » avait un texte blanc sur vert clair.",
        "La barre de mise à jour de l’onglet d’accueil reçoit la même correction et un texte plus grand.",
      ],
      "zh-CN": [
        "更新提示更醒目：右下角的卡片更大，按钮清晰易读。此前在深色主题中，“立即更新”按钮是浅绿底白字。",
        "主页上的更新栏也做了同样的修正，并加大了文字。",
      ],
    },
  },
  {
    version: "0.9.0",
    date: "2026-12-20",
    notes: {
      en: [
        "Document graph: the Markdown documents of a folder and the links between them, in one picture. Click a document to open it, search by name, zoom and drag (Ctrl+Shift+G, or View in the main menu).",
        "Wikilinks: [[Note]], [[Note|text]], [[Note#Heading]] and ![[image.png]] work in the preview. A note is found by name anywhere in the folder, not only beside the document.",
        "This “What’s new” window: it opens once after an update, and any time from the main menu.",
        "The Open, Paste, Language, Find, Reading settings and Custom AI Prompt windows now follow the same design as the rest of the app.",
        "A local link’s tooltip shows its address readably (Toplantı.md, not Toplant%C4%B1.md).",
      ],
      tr: [
        "Belge ağı: bir klasördeki Markdown belgeleri ve aralarındaki bağlantılar tek resimde. Belgeye tıklayıp açabilir, adıyla arayabilir, yakınlaştırıp sürükleyebilirsiniz (Ctrl+Shift+G ya da ana menüde Görünüm).",
        "Wiki bağlantıları: [[Not]], [[Not|metin]], [[Not#Başlık]] ve ![[resim.png]] önizlemede çalışır. Not yalnızca belgenin yanında değil, klasörün tamamında adıyla bulunur.",
        "Bu “Yenilikler” penceresi: güncellemeden sonra bir kez kendiliğinden, istediğinizde ana menüden açılır.",
        "Aç, Yapıştır, Dil, Bul, Okuma ayarları ve Özel yapay zekâ istemi pencereleri uygulamanın genel tasarımına uyduruldu.",
        "Yerel bağlantıların ipucu adresi okunur biçimde gösterir (Toplant%C4%B1.md değil, Toplantı.md).",
      ],
      de: [
        "Dokumentengraph: die Markdown-Dokumente eines Ordners und die Links zwischen ihnen in einem Bild. Klicken Sie auf ein Dokument, um es zu öffnen, suchen Sie nach Namen, zoomen und ziehen Sie (Strg+Umschalt+G oder Ansicht im Hauptmenü).",
        "Wikilinks: [[Notiz]], [[Notiz|Text]], [[Notiz#Überschrift]] und ![[bild.png]] funktionieren in der Vorschau. Eine Notiz wird anhand ihres Namens im ganzen Ordner gefunden, nicht nur neben dem Dokument.",
        "Dieses Fenster „Neuigkeiten“: Es öffnet sich einmal nach einem Update und jederzeit über das Hauptmenü.",
        "Die Fenster Öffnen, Einfügen, Sprache, Suchen, Leseeinstellungen und Eigener KI-Prompt folgen jetzt dem Design der übrigen App.",
        "Der Tooltip eines lokalen Links zeigt die Adresse lesbar an (Toplantı.md statt Toplant%C4%B1.md).",
      ],
      es: [
        "Grafo de documentos: los documentos Markdown de una carpeta y los enlaces entre ellos, en una sola imagen. Haga clic en un documento para abrirlo, busque por nombre, amplíe y arrastre (Ctrl+Mayús+G, o Ver en el menú principal).",
        "Wikienlaces: [[Nota]], [[Nota|texto]], [[Nota#Título]] y ![[imagen.png]] funcionan en la vista previa. La nota se busca por su nombre en toda la carpeta, no solo junto al documento.",
        "Esta ventana de «Novedades»: se abre una vez tras cada actualización y, cuando quiera, desde el menú principal.",
        "Las ventanas Abrir, Pegar, Idioma, Buscar, Ajustes de lectura e Instrucción de IA personalizada siguen ahora el mismo diseño que el resto de la aplicación.",
        "La información emergente de un enlace local muestra su dirección de forma legible (Toplantı.md, no Toplant%C4%B1.md).",
      ],
      fr: [
        "Graphe des documents : les documents Markdown d’un dossier et les liens qui les relient, en une seule image. Cliquez sur un document pour l’ouvrir, cherchez par nom, zoomez et faites glisser (Ctrl+Maj+G, ou Affichage dans le menu principal).",
        "Liens wiki : [[Note]], [[Note|texte]], [[Note#Titre]] et ![[image.png]] fonctionnent dans l’aperçu. Une note est retrouvée par son nom dans tout le dossier, pas seulement à côté du document.",
        "Cette fenêtre « Nouveautés » : elle s’ouvre une fois après une mise à jour, et à tout moment depuis le menu principal.",
        "Les fenêtres Ouvrir, Coller, Langue, Rechercher, Réglages de lecture et Prompt IA personnalisé suivent désormais le même design que le reste de l’application.",
        "L’infobulle d’un lien local affiche son adresse de façon lisible (Toplantı.md, et non Toplant%C4%B1.md).",
      ],
      "zh-CN": [
        "文档关系图：在一张图中查看文件夹里的 Markdown 文档及其相互链接。点击文档即可打开，可按名称搜索、缩放和拖动（Ctrl+Shift+G，或主菜单中的“视图”）。",
        "维基链接：[[笔记]]、[[笔记|文字]]、[[笔记#标题]] 和 ![[图片.png]] 可在预览中使用。笔记按名称在整个文件夹中查找，而不仅限于文档所在的位置。",
        "这个“新功能”窗口：更新后会自动打开一次，也可随时从主菜单打开。",
        "打开、粘贴、语言、查找、阅读设置和自定义 AI 提示词窗口现在与应用其余部分的设计保持一致。",
        "本地链接的提示会以可读的形式显示地址（Toplantı.md，而不是 Toplant%C4%B1.md）。",
      ],
    },
  },
  {
    version: "0.8.3",
    date: "2026-12-20",
    notes: {
      en: [
        "Updates are checked every time the app starts, not once in 24 hours, so a new release no longer shows up a day late. The switch in Settings still turns the check off.",
      ],
      tr: [
        "Güncellemeler 24 saatte bir değil, uygulama her açıldığında denetlenir; yeni sürüm artık bir gün gecikmeyle görünmez. Ayarlar’daki anahtar denetimi yine kapatır.",
      ],
      de: [
        "Updates werden bei jedem Start der App geprüft, nicht nur einmal in 24 Stunden; eine neue Version erscheint also nicht mehr einen Tag verspätet. Der Schalter in den Einstellungen schaltet die Prüfung weiterhin ab.",
      ],
      es: [
        "Las actualizaciones se comprueban cada vez que se inicia la aplicación, no una vez cada 24 horas, así que una versión nueva ya no aparece con un día de retraso. El interruptor de Ajustes sigue desactivando la comprobación.",
      ],
      fr: [
        "Les mises à jour sont vérifiées à chaque démarrage de l’application, et non une fois par 24 heures : une nouvelle version n’apparaît plus avec un jour de retard. L’interrupteur des Réglages désactive toujours la vérification.",
      ],
      "zh-CN": [
        "现在每次启动应用时都会检查更新，而不是每 24 小时一次，新版本不会再晚一天才出现。设置中的开关仍可关闭检查。",
      ],
    },
  },
  {
    version: "0.8.2",
    date: "2026-12-20",
    notes: {
      en: [
        "Updates are signed with MDViewer’s own key, so the app can update itself from its GitHub releases.",
        "Copies of 0.8.1 and earlier carry the old key and have to be updated by hand once.",
      ],
      tr: [
        "Güncellemeler MDViewer’ın kendi anahtarıyla imzalanır; uygulama GitHub sürümlerinden kendini güncelleyebilir.",
        "0.8.1 ve öncesi eski anahtarı taşır; bu kopyaların bir kez elle güncellenmesi gerekir.",
      ],
      de: [
        "Updates werden mit MDViewers eigenem Schlüssel signiert, sodass sich die App aus ihren GitHub-Releases selbst aktualisieren kann.",
        "Kopien der Version 0.8.1 und älter tragen den alten Schlüssel und müssen einmal von Hand aktualisiert werden.",
      ],
      es: [
        "Las actualizaciones se firman con la clave propia de MDViewer, de modo que la aplicación puede actualizarse sola desde sus versiones en GitHub.",
        "Las copias de la versión 0.8.1 y anteriores llevan la clave antigua y deben actualizarse a mano una vez.",
      ],
      fr: [
        "Les mises à jour sont signées avec la clé propre à MDViewer : l’application peut se mettre à jour elle-même depuis ses versions GitHub.",
        "Les copies de la version 0.8.1 et des précédentes portent l’ancienne clé et doivent être mises à jour à la main une fois.",
      ],
      "zh-CN": [
        "更新使用 MDViewer 自己的密钥签名，应用可以从其 GitHub 发布版本自行更新。",
        "0.8.1 及更早版本带有旧密钥，需要手动更新一次。",
      ],
    },
  },
  {
    version: "0.8.1",
    date: "2026-12-20",
    notes: {
      en: [
        "The Settings window follows the app’s design: the same surface, side rail and row sizes as the main menu.",
        "The app’s own drop-down lists replace the system ones in Settings, AI Lookup and the Custom AI Prompt window.",
      ],
      tr: [
        "Ayarlar penceresi uygulamanın tasarımına uyduruldu: ana menüyle aynı yüzey, yan şerit ve satır ölçüleri.",
        "Ayarlar, Yapay zekâ araması ve Özel yapay zekâ istemi pencerelerinde sistem listelerinin yerini uygulamanın kendi açılır listeleri aldı.",
      ],
      de: [
        "Das Einstellungsfenster folgt dem Design der App: dieselbe Fläche, dieselbe Seitenleiste und dieselben Zeilengrößen wie das Hauptmenü.",
        "In den Einstellungen, in der KI-Suche und im Fenster Eigener KI-Prompt ersetzen die eigenen Auswahllisten der App die des Systems.",
      ],
      es: [
        "La ventana de Ajustes sigue el diseño de la aplicación: la misma superficie, barra lateral y tamaños de fila que el menú principal.",
        "Las listas desplegables propias de la aplicación sustituyen a las del sistema en Ajustes, en la búsqueda con IA y en la ventana Instrucción de IA personalizada.",
      ],
      fr: [
        "La fenêtre Réglages suit le design de l’application : la même surface, la même barre latérale et les mêmes tailles de ligne que le menu principal.",
        "Les listes déroulantes propres à l’application remplacent celles du système dans les Réglages, la recherche IA et la fenêtre Prompt IA personnalisé.",
      ],
      "zh-CN": [
        "设置窗口遵循应用的设计：与主菜单相同的底面、侧边栏和行尺寸。",
        "在设置、AI 查询和自定义 AI 提示词窗口中，应用自带的下拉列表取代了系统下拉列表。",
      ],
    },
  },
];

/** A release's notes in the interface language, English for one it does not know. */
export function notesFor(release: Release, locale: string): string[] {
  const exact = NOTE_LANGUAGES.find((l) => l.toLowerCase() === locale.toLowerCase());
  const base = NOTE_LANGUAGES.find((l) => l.split("-")[0] === locale.toLowerCase().split("-")[0]);
  return release.notes[exact ?? base ?? "en"];
}

const SEEN_KEY = "mdviewer_seen_version";

/**
 * Whether to open "What's new" by itself at this launch, and remember that
 * this version has been seen. It opens once after an update: when the version
 * last seen is another one, or none was recorded (a copy older than this
 * window). A first launch of a fresh install records the version and shows
 * nothing: there is nothing new to someone who has never used the app.
 */
export function whatsNewDue(current: string, firstRun: boolean): boolean {
  if (!current) return false;
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === current) return false;
    localStorage.setItem(SEEN_KEY, current);
    return !firstRun && RELEASES.some((r) => r.version === current);
  } catch {
    // No storage: it could never be marked as seen, so never open it unasked.
    return false;
  }
}
