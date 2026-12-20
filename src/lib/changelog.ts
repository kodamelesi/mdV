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
