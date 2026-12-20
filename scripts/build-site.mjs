// Builds the project's web page: node scripts/build-site.mjs <out folder>
//
// One template, two languages: Turkish at the root and English under en/.
// The screenshots are the README's (.github/assets), so they are kept once.
// Everything is linked relatively, so the page works from any address.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = process.argv[2];
if (!out) {
  console.error("usage: node scripts/build-site.mjs <out folder>");
  process.exit(1);
}

const REPO = "https://github.com/kodamelesi/mdV";
const LATEST = `${REPO}/releases/latest`;

const TEXT = {
  tr: {
    lang: "tr",
    title: "MDViewer: Markdown okuyucu ve düzenleyici",
    description: "Windows, macOS ve Linux için ücretsiz, açık kaynaklı Markdown okuyucu ve düzenleyici. Telemetri yok, hesap yok.",
    other: "English", otherHref: "en/",
    nav: ["Özellikler", "Ekran görüntüleri", "İndir", "Gizlilik"],
    h1: "Markdown için sakin bir çalışma alanı",
    tagline: "MDViewer, Markdown dosyalarınızı güzel bir sayfa gibi okutur ve aynı yerde düzenletir. Windows, macOS ve Linux'ta çalışır; ücretsiz ve açık kaynaklıdır.",
    download: "İndir", downloadFor: { windows: "Windows için indir", macos: "macOS için indir", linux: "Linux için indir" },
    source: "Kaynak kodu",
    version: "Sürüm {v} · MIT lisansı · telemetri yok",
    versionPlain: "MIT lisansı · telemetri yok",
    readerAlt: "Dosya ağacı ve başlıklar paneliyle okuma görünümü",
    featuresTitle: "Okumak, yazmak ve notları bir arada tutmak için",
    featuresLead: "Dosyalarınız düz Markdown olarak diskinizde kalır. MDViewer onları bir klasörün içinde gezilebilir, aranabilir ve birbirine bağlı hâle getirir.",
    features: [
      ["book", "Rahat okuma", "Temiz bir sayfa düzeni, açık ve koyu tema, başlıklar paneli, odak kipi. Mermaid diyagramları, matematik formülleri, renklendirilmiş kod, dipnotlar ve uyarı kutuları çizilir."],
      ["pen", "Düzenleyici", "Yan yana önizleme, eşzamanlı kaydırma, tablo düzenleme (Tab ile hücre gezme, kendiliğinden hizalama), otomatik kaydetme ve çökme sonrası kurtarma."],
      ["link", "Bağlı notlar", "[[Wiki bağlantıları]], geri bağlantılar, etiketler ve belge ağı. Bir belgeyi yeniden adlandırınca klasördeki bağlantılar da güncellenir."],
      ["folder", "Klasörle çalışma", "Bir klasörü açın, dosya ağacından gezin, bütün belgelerde arayın ve değiştirin. Günlük not ve şablonlarla yeni belge başlatın."],
      ["command", "Komut paleti", "Her komuta Ctrl+Shift+P ile yazarak ulaşın, Ctrl+G ile adının birkaç harfinden dosyaya gidin. Bütün kısayollar değiştirilebilir."],
      ["share", "Dışa aktarma", "Belgeyi tek dosyalık HTML olarak kaydedin ya da yazdırın. GitHub, GitLab ve Bitbucket adreslerinden belge açın."],
      ["globe", "Altı dil", "Arayüz Türkçe, İngilizce, Almanca, İspanyolca, Fransızca ve Çince. Sürüm notları da kendi dilinizde."],
      ["shield", "Sizin dosyalarınız", "Hesap yok, bulut yok, telemetri yok. Uygulama yerel dosyaları çevrimdışı işler ve kendini imzalı güncellemelerle yeniler."],
    ],
    galleryTitle: "Ekran görüntüleri",
    gallery: [
      ["workspace", "Çalışma alanı", "Son dosyalar, şablonlar ve hızlı işlemler."],
      ["split-dark", "Bölünmüş görünüm", "Solda kaynak, sağda önizleme; koyu temada."],
      ["graph", "Belge ağı", "Klasördeki belgeler ve aralarındaki bağlantılar."],
      ["palette", "Komut paleti", "Komutları yazarak bulun ve çalıştırın."],
      ["table", "Tablo düzenleme", "Sütunlar yazdıkça hizalanır."],
      ["callouts", "Uyarı kutuları", "Obsidian tarzı not, ipucu ve uyarı blokları."],
      ["replace", "Klasörde bul ve değiştir", "Bütün belgelerde tek seferde."],
      ["settings-language", "Ayarlar", "Tema, yazı tipi, dil ve daha fazlası."],
    ],
    downloadTitle: "İndir",
    downloadLead: "Ücretsiz. Kurulu sürümler yeni sürümleri kendiliğinden alır.",
    windows: { req: "Windows 10 ve 11, 64 bit", main: "Kurulum paketini indir", alt: "Kurulumsuz (zip)", note: "WebView2 gerekir; Windows 11'de hazır gelir, yoksa kurulum indirir." },
    macos: { req: "macOS 10.15 ve üzeri, Apple Silicon ve Intel", main: "DMG dosyasını indir", alt: "ya da Homebrew ile:", note: "Uygulama Apple imzası taşımaz. DMG ile kurduysanız ilk açılışta Sistem Ayarları → Gizlilik ve Güvenlik → “Yine de Aç” gerekir; Homebrew bunu kendisi halleder." },
    linux: { req: "x86-64", main: "AppImage indir", alt: ".deb paketi", note: "Linux sürümü yenidir. Kendiliğinden güncelleme yalnızca AppImage'da çalışır." },
    allReleases: "Bütün sürümler ve sürüm notları",
    privacyTitle: "Gizlilik",
    privacyLead: "MDViewer telemetri içermez: kullanım verisi, hata raporu ya da cihaz kimliği toplamaz ve göndermez.",
    privacyLocal: ["Belgeleriniz, ayarlarınız ve taslaklarınız yalnızca bilgisayarınızda durur.", "Hesap açmak gerekmez.", "Kaynak kodu açıktır; ne yaptığını herkes okuyabilir."],
    privacyNetTitle: "İnternete yalnızca şunlar için çıkar:",
    privacyNet: [["Güncelleme denetimi", "GitHub'a sorar; ayarlardan kapatılabilir."], ["URL'den belge açma", "yazdığınız adrese gider."], ["Uzak resimler", "belgedeki resmin sunucusundan gelir."], ["Web'de arama", "seçtiğiniz metni tarayıcınızda açar."]],
    footer: "MIT lisanslı açık kaynak yazılım.",
    based: "MDHero 0.2.12 kaynak koduna dayanır.",
    issues: "Sorun bildir",
  },
  en: {
    lang: "en",
    title: "MDViewer: a Markdown viewer and editor",
    description: "A free, open-source Markdown viewer and editor for Windows, macOS and Linux. No telemetry, no account.",
    other: "Türkçe", otherHref: "../",
    nav: ["Features", "Screenshots", "Download", "Privacy"],
    h1: "A calm place for Markdown",
    tagline: "MDViewer shows your Markdown files as a well-set page and lets you edit them in the same place. It runs on Windows, macOS and Linux, and it is free and open source.",
    download: "Download", downloadFor: { windows: "Download for Windows", macos: "Download for macOS", linux: "Download for Linux" },
    source: "Source code",
    version: "Version {v} · MIT licence · no telemetry",
    versionPlain: "MIT licence · no telemetry",
    readerAlt: "The reading view with the file tree and the outline",
    featuresTitle: "For reading, writing and keeping notes together",
    featuresLead: "Your files stay on your disk as plain Markdown. MDViewer makes a folder of them browsable, searchable and linked.",
    features: [
      ["book", "Comfortable reading", "A clean page, light and dark themes, an outline panel and a focus mode. Mermaid diagrams, maths, highlighted code, footnotes and callouts are drawn."],
      ["pen", "The editor", "Side-by-side preview with synced scrolling, table editing (Tab between cells, columns that align themselves), automatic saving and recovery after a crash."],
      ["link", "Linked notes", "[[Wikilinks]], backlinks, tags and a document graph. Renaming a document updates the links to it in the folder."],
      ["folder", "Working in a folder", "Open a folder, browse its file tree, search and replace across every document. Start new documents from a daily note or a template."],
      ["command", "Command palette", "Reach any command by typing with Ctrl+Shift+P, and jump to a file from a few letters of its name with Ctrl+G. Every shortcut can be changed."],
      ["share", "Export", "Save a document as a single HTML file, or print it. Open documents from GitHub, GitLab and Bitbucket addresses."],
      ["globe", "Six languages", "The interface comes in English, Turkish, German, Spanish, French and Chinese, and so do the release notes."],
      ["shield", "Your files", "No account, no cloud, no telemetry. The app works on local files offline and updates itself with signed releases."],
    ],
    galleryTitle: "Screenshots",
    gallery: [
      ["workspace", "Workspace", "Recent files, templates and quick actions."],
      ["split-dark", "Split view", "Source on the left, preview on the right; in the dark theme."],
      ["graph", "Document graph", "The documents of a folder and the links between them."],
      ["palette", "Command palette", "Find and run commands by typing."],
      ["table", "Table editing", "Columns line up as you type."],
      ["callouts", "Callouts", "Obsidian-style note, tip and warning blocks."],
      ["replace", "Replace in folder", "Across every document at once."],
      ["settings-language", "Settings", "Theme, typeface, language and more."],
    ],
    downloadTitle: "Download",
    downloadLead: "Free. Installed copies pick up new versions by themselves.",
    windows: { req: "Windows 10 and 11, 64-bit", main: "Download the installer", alt: "Portable (zip)", note: "Needs WebView2; it comes with Windows 11, and the installer fetches it otherwise." },
    macos: { req: "macOS 10.15 or later, Apple Silicon and Intel", main: "Download the DMG", alt: "or with Homebrew:", note: "The app is not signed by Apple. After installing from the DMG, the first launch needs System Settings → Privacy & Security → “Open Anyway”; Homebrew takes care of that." },
    linux: { req: "x86-64", main: "Download the AppImage", alt: ".deb package", note: "The Linux version is new. Only the AppImage updates itself." },
    allReleases: "All releases and release notes",
    privacyTitle: "Privacy",
    privacyLead: "MDViewer has no telemetry: it does not collect or send usage data, crash reports or a device identifier.",
    privacyLocal: ["Your documents, settings and drafts stay on your computer.", "There is no account.", "The source is open; anyone can read what it does."],
    privacyNetTitle: "It uses the network only for:",
    privacyNet: [["The update check", "asks GitHub; it can be turned off in Settings."], ["Opening a document from a URL", "goes to the address you typed."], ["Remote images", "come from the server that holds the image."], ["Searching the web", "opens the text you selected in your browser."]],
    footer: "Open-source software under the MIT licence.",
    based: "Based on the MDHero 0.2.12 source code.",
    issues: "Report a problem",
  },
};

const ICONS = {
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 8h6M9 12h6"/>',
  pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  command: '<path d="M5 8l4 4-4 4M12 16h7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.500 0 18M12 3c-3 3.5-3 14.500 0 18"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
};

/** The start page's landscape (src/lib/components/Landscape.svelte), drawn once here. */
function landscape() {
  const forest = (count, base, slope, size) => {
    let seed = count;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: count }, (_, i) => {
      const x = (1000 * i) / count;
      const y = base - slope * Math.pow((x - 650) / 365, 2) + 3 * Math.sin(x / 27);
      return { x, y, h: size * (0.22 + random() * 0.78) };
    });
  };
  const fir = (t) => `<use href="#fir" transform="translate(${t.x.toFixed(1)} ${t.y.toFixed(1)}) scale(${(t.h / 100).toFixed(3)})"/>`;
  const distant = forest(460, 183, 38, 14).map(fir).join("");
  const near = forest(190, 242, 61, 54).filter((t) => t.x > 852 || t.x < 465).map(fir).join("");
  // The picture stretches to the box it is in, which would turn the sun into
  // an egg. So the sun is not part of the drawing: it is a round element of
  // its own, between the sky and everything that stands in front of it.
  return `<div class="scene" aria-hidden="true">
<svg viewBox="0 0 1000 260" preserveAspectRatio="none">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#d8e4dc"/><stop offset=".6" stop-color="#ffe5bf"/></linearGradient></defs>
<path fill="url(#sky)" d="M0 0H1000V260H0Z"/>
</svg>
<i class="sun"></i>
<svg viewBox="0 0 1000 260" preserveAspectRatio="none">
<defs>
<linearGradient id="fade"><stop class="fade" stop-color="#f8efd9"/><stop class="fade" offset=".24" stop-color="#f8efd9" stop-opacity=".99"/><stop class="fade" offset=".57" stop-color="#f8efd9" stop-opacity="0"/></linearGradient>
<linearGradient id="water" x2="0" y2="1"><stop stop-color="#f3d7ac"/><stop offset="1" stop-color="#6caaa1"/></linearGradient>
<path id="fir" d="M0 -100L-6 -77L-3 -79L-11 -59L-6 -61L-16 -42L-10 -44L-20 -22L-14 -25L-24 0H24L14 -25L20 -22L10 -44L16 -42L6 -61L11 -59L3 -79L6 -77Z"/>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter>
</defs>
<path fill="#fff4d6" d="M502 62l63-4 32 1 72 4zM735 78l70-5 35 2 44 4zM627 102l92-3 66 4z"/>
<path fill="#b4b9a4" d="M0 167L480 106 574 135 630 112 656 119 716 146 811 84 830 89 925 36 1000 64V201H0Z"/>
<path fill="#779991" d="M0 111L320 30 418 93 469 72 504 95 527 97 591 139 682 165 815 114 847 116 922 71 1000 38V202H0Z"/>
<path fill="#487975" d="M0 75L390 69 455 123 492 130 569 159 635 176 711 156 746 156 862 124 931 93 1000 91V200H0Z"/>
<g fill="#295c56">${distant}<path d="M0 60L410 162 543 175 654 180 760 176 921 156 1000 139V210H0Z"/></g>
<path fill="url(#water)" d="M0 184H1000V260H0Z"/>
<path fill="#fbd697" d="M692 186h59l-31 4 44 2-79 3 43 3-50 3 79 1-22 4 27 2-94 4 60-6-42-3 17-5-25-4 46-6z"/>
<path fill="#34655c" d="M0 148L450 177 599 185 446 192 552 199 0 218ZM1000 142L768 188 917 193 824 205 1000 201Z"/>
<g fill="#143f3a">${near}<path d="M0 69L380 200 458 224 589 251 655 260H0ZM1000 162L857 218 779 236 891 239 730 260H1000Z"/><use href="#fir" transform="translate(961 210) scale(1.73)"/><use href="#fir" transform="translate(925 206) scale(1.18)"/><use href="#fir" transform="translate(997 200) scale(2.12)"/><path d="M635 216h38l-8 6h-21zM655 178v36h-16z"/></g>
<path fill="#fff3ca" d="M658 186l15 28h-15zM599 229h70l-23 2zM729 223h52l-44 2z"/>
<path d="M563 49q8 0 12 7 2-7 11-10M601 73q6 0 9 5 3-6 9-6M613 36q6 0 10 5 1-6 8-8" fill="none" stroke="#234c44" stroke-width="2.5"/>
<path fill="url(#fade)" d="M0 0H1000V260H0Z"/>
<path filter="url(#grain)" opacity=".14" d="M0 0H1000V260H0Z"/>
</svg>
</div>`;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(t, base) {
  const shots = `${base}assets/${t.lang}/`;
  const os = (id, name, extra) => `
      <div class="os" data-os="${id}">
        <h3>${name}</h3>
        <p class="req">${esc(t[id].req)}</p>
        ${extra}
        <p class="note">${esc(t[id].note)}</p>
      </div>`;
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://kodamelesi.github.io/mdV/assets/${t.lang}/reader.png">
<link rel="icon" href="${base}favicon.png">
<link rel="alternate" hreflang="${t.lang === "tr" ? "en" : "tr"}" href="${t.otherHref}">
<link rel="stylesheet" href="${base}style.css">
<style>@media (prefers-color-scheme: dark) { .fade { stop-color:#143e39 } }</style>
</head>
<body>
<header class="bar"><div class="wrap">
  <a class="brand" href="#top"><img src="${base}icon.png" alt="" width="30" height="30">MDViewer</a>
  <nav>
    <a href="#features">${esc(t.nav[0])}</a>
    <a href="#screenshots">${esc(t.nav[1])}</a>
    <a href="#download">${esc(t.nav[2])}</a>
    <a href="#privacy">${esc(t.nav[3])}</a>
    <a href="${REPO}">GitHub</a>
  </nav>
  <a class="lang" href="${t.otherHref}" lang="${t.lang === "tr" ? "en" : "tr"}">${esc(t.other)}</a>
</div></header>

<main id="top">
  <div class="wrap">
    <div class="hero">
      ${landscape()}
      <div class="hero-text">
        <h1>${esc(t.h1)}</h1>
        <p>${esc(t.tagline)}</p>
        <div class="actions">
          <a class="btn primary" href="#download" data-main-download data-windows="${esc(t.downloadFor.windows)}" data-macos="${esc(t.downloadFor.macos)}" data-linux="${esc(t.downloadFor.linux)}"><span>${esc(t.download)}</span></a>
          <a class="btn light" href="${REPO}">${esc(t.source)}</a>
        </div>
        <p class="version" data-version="${esc(t.version)}">${esc(t.versionPlain)}</p>
      </div>
    </div>
    <div class="shot"><img src="${shots}reader.png" alt="${esc(t.readerAlt)}" width="1740" height="1080"></div>
  </div>

  <section id="features"><div class="wrap">
    <span class="kicker"></span>
    <h2>${esc(t.featuresTitle)}</h2>
    <p class="lead">${esc(t.featuresLead)}</p>
    <div class="grid">${t.features.map(([icon, title, text]) => `
      <div class="card"><div class="tile"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`).join("")}
    </div>
  </div></section>

  <section id="screenshots"><div class="wrap">
    <span class="kicker"></span>
    <h2>${esc(t.galleryTitle)}</h2>
    <div class="gallery">${t.gallery.map(([file, title, text]) => `
      <figure><a class="shot" href="${shots}${file}.png"><img loading="lazy" src="${shots}${file}.png" alt="${esc(title)}"></a><figcaption><strong>${esc(title)}.</strong> ${esc(text)}</figcaption></figure>`).join("")}
    </div>
  </div></section>

  <section id="download"><div class="wrap">
    <span class="kicker"></span>
    <h2>${esc(t.downloadTitle)}</h2>
    <p class="lead">${esc(t.downloadLead)}</p>
    <div class="downloads">${os("windows", "Windows", `<a class="btn" href="${LATEST}" data-file="windows">${esc(t.windows.main)}</a>
        <p class="alt"><a href="${LATEST}" data-file="portable">${esc(t.windows.alt)}</a></p>`)}${os("macos", "macOS", `<a class="btn" href="${LATEST}" data-file="macos">${esc(t.macos.main)}</a>
        <p class="alt">${esc(t.macos.alt)}</p>
        <pre><code>brew install --cask kodamelesi/tap/mdviewer</code></pre>`)}${os("linux", "Linux", `<a class="btn" href="${LATEST}" data-file="linux">${esc(t.linux.main)}</a>
        <p class="alt"><a href="${LATEST}" data-file="deb">${esc(t.linux.alt)}</a></p>`)}
    </div>
    <p class="lead" style="font-size:15px;margin-top:22px"><a href="${REPO}/releases">${esc(t.allReleases)}</a></p>
  </div></section>

  <section id="privacy"><div class="wrap">
    <span class="kicker"></span>
    <h2>${esc(t.privacyTitle)}</h2>
    <p class="lead">${esc(t.privacyLead)}</p>
    <div class="privacy">
      <ul>${t.privacyLocal.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      <div><p>${esc(t.privacyNetTitle)}</p><ul>${t.privacyNet.map(([what, how]) => `<li><strong>${esc(what)}:</strong> ${esc(how)}</li>`).join("")}</ul></div>
    </div>
  </div></section>
</main>

<footer><div class="wrap">
  <span class="grow">MDViewer · ${esc(t.footer)} ${esc(t.based)}</span>
  <a href="${REPO}">GitHub</a>
  <a href="${REPO}/issues">${esc(t.issues)}</a>
  <a href="${t.otherHref}">${esc(t.other)}</a>
</div></footer>
<script src="${base}site.js" defer></script>
</body>
</html>
`;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "en"), { recursive: true });
writeFileSync(join(out, "index.html"), page(TEXT.tr, ""));
writeFileSync(join(out, "en", "index.html"), page(TEXT.en, "../"));
for (const file of ["style.css", "site.js"]) cpSync(join(root, "site", file), join(out, file));
cpSync(join(root, ".github", "assets"), join(out, "assets"), { recursive: true });
cpSync(join(root, "src-tauri", "icons", "128x128@2x.png"), join(out, "icon.png"));
cpSync(join(root, "static", "favicon.png"), join(out, "favicon.png"));
// GitHub Pages runs Jekyll over a site unless this file is there.
writeFileSync(join(out, ".nojekyll"), "");
console.log(`site written to ${out}: ${readFileSync(join(out, "index.html")).length} bytes`);
