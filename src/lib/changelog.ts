/**
 * What changed in each MDViewer release, newest first: the text of the
 * "What's new" window. A release adds its entry at the top; a unit test
 * fails when the newest entry is not the version being built.
 *
 * Notes are written in English and Turkish; the other interface languages
 * read the English ones.
 */

export interface Release {
  version: string;
  /** Release day, `YYYY-MM-DD`. */
  date: string;
  notes: { en: string[]; tr: string[] };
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
    },
  },
];

/** A release's notes in the interface language, English when there are none. */
export function notesFor(release: Release, locale: string): string[] {
  return locale === "tr" ? release.notes.tr : release.notes.en;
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
