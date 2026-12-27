<div align="center">

<img src="src/lib/assets/mark.svg" width="88" alt="">

# MDViewer

Windows, macOS ve Linux için Markdown okuyucu ve düzenleyici.

[![Release](https://img.shields.io/github/v/release/kodamelesi/mdV?style=flat-square)](https://github.com/kodamelesi/mdV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kodamelesi/mdV/total?style=flat-square)](https://github.com/kodamelesi/mdV/releases)
[![License](https://img.shields.io/github/license/kodamelesi/mdV?style=flat-square)](LICENSE)
![Windows](https://img.shields.io/badge/Windows-x64-blue?style=flat-square)
![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-lightgrey?style=flat-square&logo=apple)
![Linux](https://img.shields.io/badge/Linux-x64-E95420?style=flat-square&logo=linux&logoColor=white)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri)](https://tauri.app)

[English](README.en.md) · **Türkçe**

**[Son sürümü indir](https://github.com/kodamelesi/mdV/releases/latest)** · [Web sitesi](https://kodamelesi.github.io/mdV/)

<img src=".github/assets/tr/reader.png" width="860" alt="Dosya ağacı ve başlıklar paneliyle okuma görünümü">

</div>

[MDHero 0.2.12](https://github.com/vaibhav-kakde-in/mdhero/commit/40c1f19) kaynak koduna dayanır. Telif hakkı © 2026 Vaibhav Kakde. [MIT lisansı](LICENSE) geçerlidir.

## Ekran görüntüleri

<table>
<tr>
<td width="50%"><img src=".github/assets/tr/workspace.png" alt="Çalışma alanı"></td>
<td width="50%"><img src=".github/assets/tr/split-dark.png" alt="Koyu temada bölünmüş görünüm"></td>
</tr>
<tr>
<td align="center"><em>Çalışma alanı</em></td>
<td align="center"><em>Koyu temada bölünmüş görünüm</em></td>
</tr>
<tr>
<td><img src=".github/assets/tr/menu.png" alt="Ana menü"></td>
<td><img src=".github/assets/tr/settings-language.png" alt="Ayarlar"></td>
</tr>
<tr>
<td align="center"><em>Ana menü</em></td>
<td align="center"><em>Ayarlar</em></td>
</tr>
<tr>
<td><img src=".github/assets/tr/palette.png" alt="Komut paleti"></td>
<td><img src=".github/assets/tr/callouts.png" alt="Uyarı kutuları"></td>
</tr>
<tr>
<td align="center"><em>Komut paleti</em></td>
<td align="center"><em>Uyarı kutuları</em></td>
</tr>
<tr>
<td><img src=".github/assets/tr/table.png" alt="Tablo düzenleme"></td>
<td><img src=".github/assets/tr/replace.png" alt="Klasörde bul ve değiştir"></td>
</tr>
<tr>
<td align="center"><em>Tablo düzenleme</em></td>
<td align="center"><em>Klasörde bul ve değiştir</em></td>
</tr>
</table>

## İndirme

Son sürüm [Releases](https://github.com/kodamelesi/mdV/releases/latest) sayfasındadır.

- `MDViewer_<sürüm>_x64-setup.exe` uygulamayı kurar ve `.md`, `.markdown`, `.mdown`, `.mkd` dosyalarını MDViewer ile ilişkilendirir.
- `MDViewer-portable.zip` kurulum gerektirmez; içindeki `MDViewer.exe` doğrudan çalışır.
- `MDViewer_<sürüm>_macos-universal.dmg` macOS içindir (Apple Silicon ve Intel). Açıp MDViewer'ı Uygulamalar klasörüne sürükleyin.
- `MDViewer_<sürüm>_amd64.AppImage` ve `MDViewer_<sürüm>_amd64.deb` Linux içindir (x86-64). AppImage'ı çalıştırılabilir yapıp açın (`chmod +x`); `.deb` Debian ve Ubuntu'da `sudo apt install ./MDViewer_<sürüm>_amd64.deb` ile kurulur. Linux sürümü Ubuntu 26.04'te denendi. İkisi de kendiliğinden güncellenir; `.deb` kurulumu güncellerken yönetici parolası sorar.

macOS'te Homebrew ile de kurulabilir; bu yol aşağıdaki "ilk açılış" adımını da kendisi halleder:

```sh
brew install --cask kodamelesi/tap/mdviewer
```

Windows'ta WebView2 Runtime gerekir. Kurulum dosyaları Windows kod imzası taşımadığı için SmartScreen ilk çalıştırmada uyarı gösterebilir.

### macOS'te ilk açılış

macOS sürümü GitHub'da derlenir ve bir Apple geliştirici kimliğiyle imzalı değildir. Bu yüzden indirilen kopyayı macOS ilk seferde açmaz ("hasarlı" ya da "geliştiricisi doğrulanamıyor" der). Uygulamayı Uygulamalar klasörüne taşıdıktan sonra Terminal'de bir kez şunu çalıştırın:

```sh
xattr -cr /Applications/MDViewer.app
```

Ya da açmayı deneyip Sistem Ayarları → Gizlilik ve Güvenlik bölümünde **Yine de Aç**'ı seçin. macOS'te menü, ekranın üstündeki menü çubuğundadır.

## Kullanım

Yerel dosyaları sürükleyip bırakabilir, Ctrl+O ile açabilir veya komut satırında ilk parametre olarak verebilirsiniz. Ctrl+E düzenlemeye geçer, Ctrl+S kaydeder. Bölünmüş görünümde canlı önizlemeyi sağa veya sola alabilirsiniz. PDF oluşturmak için yazdırma penceresinde Microsoft Print to PDF seçin.

Kod blokları renklendirilir, KaTeX ile matematik ve Mermaid ile diyagramlar görüntülenir. `<details>` / `<summary>` ile yazılan açılır bölümler ve görev listeleri desteklenir; `- [>]` süren bir görevi gösterir. Ön bilgisinde `marp: true` bulunan belgeler sunum olarak açılabilir.

macOS'te kısayollarda Ctrl yerine ⌘ (Cmd) kullanılır. F1 ya da **Yardım → Kısayollar**, uygulamadaki bütün kısayolları listeler; her biri oradan değiştirilebilir.

Arayüz Türkçe, İngilizce, Almanca, İspanyolca, Fransızca ve Basitleştirilmiş Çince olarak kullanılabilir. Dil ilk açılışta sorulur.

## Ayarlar

Ctrl+, ayarlar penceresini açar. Pencere beş bölümden oluşur:

- **Genel:** tema (sistem, açık, koyu), dil ve otomatik güncelleme denetimi.
- **Sekmeler ve pencere:** açılışta sekmeleri geri yükleme, dosyaları var olan pencerede açma, sekmeleri yanda gösterme, Esc ile kapatma.
- **Okuma:** odaklanma modu, tek satır sonlarını koruma, Marp belgelerini sunum olarak açma.
- **Düzenleyici:** satır numaraları, sözdizimi renklendirme ve bölünmüş görünümde önizlemenin tarafı.
- **Yapay zekâya sor:** seçili metnin gönderileceği sağlayıcılar ve kayıtlı istemler.

## Belge içinde gezinme

Bir belge açıkken **Dosyalar** düğmesi soldaki ağacı açar. İlk dizin belgenin bulunduğu klasördür. Klasör simgesinden farklı bir kök seçebilir, yukarı okla üst dizine çıkabilirsiniz. Yalnızca kendisinde veya alt dizinlerinde Markdown belgesi bulunan klasörler listelenir. Ağaç Markdown ve desteklenen metin dosyalarını gösterir. Noktayla başlayan öğeler ve sembolik bağlantılar atlanır.

**Başlıklar** sağdaki belge dizinini açar. Okurken başlığa, düzenlerken ilgili satıra götürür. Panel genişliğini sol kenarından sürükleyerek değiştirebilirsiniz. Dar pencerelerde paneller belgenin üzerinde açılır. **…** menüsünde kaynak görünümü, yapıştırma, URL açma, kopyalama, PDF ve ayarlar bulunur.

macOS'te komutların tamamı ekranın üstündeki menü çubuğundadır. Windows'ta sol üstteki **☰** düğmesi temayla uyumlu ana menüyü açar. Ok tuşlarıyla bölümler ve komutlar arasında geçiş yapabilir, Enter ile seçebilir ve Esc ile menüyü kapatabilirsiniz. Pencereyi taşımak için üst çubuğun boş alanından sürükleyin. Aynı alana çift tıklayarak pencereyi büyütün veya eski boyutuna döndürün.

## Belge ağı ve wiki bağlantıları

Ctrl+Shift+G veya ana menüde **Görünüm → Belge ağı**, bir klasördeki Markdown belgelerini ve aralarındaki bağlantıları tek resimde gösterir. Her belge bir nokta, her bağlantı bir çizgidir; çok bağlantılı belgeler daha büyük, açık olan belge farklı renkte çizilir.

<div align="center"><img src=".github/assets/tr/graph.png" width="760" alt="Belge ağı"></div>

Bir noktaya tıklamak belgeyi açar. Üzerine gelince komşuları öne çıkar, sürükleyerek taşıyabilir, tekerlekle yakınlaştırabilirsiniz. Arama kutusu adı uyan belgeleri öne çıkarır, Enter en iyi eşleşmeyi açar.

Ağ, Dosyalar panelinde açık olan klasörü tarar. Panel kapalıysa belgeyi içeren sabitlenmiş klasöre, o da yoksa belgenin kendi klasörüne bakar. Noktayla başlayan klasörler ile `node_modules`, `target`, `dist`, `build` gibi klasörler atlanır; en fazla 1500 belge gösterilir.

Obsidian tarzı bağlantılar önizlemede çalışır ve ağda sayılır: `[[Not]]`, `[[Not|görünen metin]]`, `[[Not#Başlık]]` ve `![[resim.png]]`. Not, yalnızca belgenin yanında değil klasörün tamamında adıyla aranır; uzantı yazmak gerekmez.

## Komutlar ve düzenleyici

- **Komut paleti:** Ctrl+Shift+P uygulamadaki her komutu yazarak bulup çalıştırır.
- **Dosyaya git:** Ctrl+G klasördeki bir belgeyi adının birkaç harfiyle açar.
- **Bağlantı ve etiket önerisi:** düzenleyicide `[[` yazınca klasördeki belgeler, `#` ve bir harf yazınca etiketler listelenir. Oklarla gezilir, Enter ya da Tab seçer, Esc kapatır.
- **Tablolar:** düzenleyicide tablonun içinde Tab sonraki, Shift+Tab önceki hücreye gider; Enter bir alt satıra iner, son satırda yenisini açar. Sütunlar yol üstünde hizalanır. Tablo ekleme, satır ve sütun ekleme ve silme komut paletindedir.
- **Otomatik kaydetme:** Ayarlar → Düzenleyici'den açılır; yazmayı bıraktıktan iki saniye sonra ve pencereden ayrılınca dosyaya yazar.
- **Kurtarma:** kaydedilmemiş metin kenarda tutulur. Uygulama sormadan kapanırsa (çökme, elektrik kesintisi) sonraki açılışta geri gelir.
- **Sürüm geçmişi:** her kayıtta belgenin önceki hali saklanır. Dosya menüsü → Sürüm Geçmişi eski halleri tarihleriyle listeler, dönünce neyin değişeceğini satır satır gösterir ve seçilene döndürür. Belge başına son 50 hal, en fazla 90 gün tutulur; otomatik kayıtlar beş dakikada bir tek sürümde birleşir.
- **Yazım denetimi:** Ayarlar → Düzenleyici'den açılır. Yazılan yerde, sistemin yazım denetiminin tanımadığı sözcüklerin altı çizilir; genellikle yalnızca sistemin dilini bilir. Shift+sağ tık önerileri gösterir.
- **Uyarı kutuları:** `> [!note]`, `> [!tip]`, `> [!warning]` gibi Obsidian blokları renkli kutu olarak çizilir; `> [!note]-` katlanmış başlar.

## Notlarla çalışma

- **Yeniden adlandırma:** F2 açık belgeye yeni ad verir ve klasörde ona giden `[[wiki]]` ve Markdown bağlantılarını günceller.
- **Klasörde değiştirme:** Klasörde Ara penceresindeki değiştirme alanı, bulunan metni bütün belgelerde değiştirir; önce onay ister.
- **Günlük not:** Ctrl+Shift+D bugünün notunu açar, yoksa oluşturur.
- **Günlük not takvimi:** bir ayın günlerini gösterir, notu olanları işaretler. Seçilen günün notu açılır, yoksa oluşturulur.
- **Görevler:** Ctrl+Shift+K klasördeki bütün `- [ ]` görevlerini belgelerine göre tek sayfada toplar. Kutuya tıklamak görevi kendi belgesinde işaretler.
- **Yan yana iki belge:** Görünüm menüsü, sayfanın ya da bir sekmenin sağ tık menüsü, ikinci bir belgeyi öndekinin yanında gösterir.
- **Şablonlar:** Ctrl+Shift+N, `Templates` klasöründeki bir belgeden yeni belge başlatır. `{{date}}`, `{{time}}` ve `{{title}}` doldurulur; "Günlük" adlı şablon günlük notların başlangıcıdır. Klasörler Ayarlar → Düzenleyici'den değişir.
- **Etiket listesi:** Ctrl+Shift+L klasördeki etiketleri sayılarıyla listeler; birini seçince o etiketi taşıyan belgeler gelir.
- **Geri bağlantılar:** Başlıklar paneli, açık belgeye bağlantı veren diğer belgeleri de listeler.
- **Klasörde arama:** Ctrl+Shift+H klasördeki bütün belgelerde arar ve sonucu bulunduğu satırda açar.
- **Etiketler:** `#etiket` ve ön bilgideki `tags:` tıklanabilir; tıklamak o etiketi klasörde arar. Belge ağı etiketlere göre süzülebilir.
- **Not gömme:** `![[Not]]` o notu belgenin içinde gösterir, `![[Not#Başlık]]` yalnızca o bölümünü.
- **Görevler:** önizlemedeki onay kutularına tıklamak dosyadaki `- [ ]` satırını değiştirir.
- **Resim yapıştırma:** düzenleyiciye yapıştırılan resim belgenin yanındaki `images/` klasörüne kaydedilir ve bağlantısı eklenir.
- **Renk önizlemesi:** `#1A1B26`, `rgb(26, 27, 38)` ya da `hsl(235, 19%, 13%)` gibi bir renk kodunun üzerine gelince renk küçük bir kartta görünür.
- **Bağlantı önizlemesi:** başka bir belgeye giden bağlantının üzerinde durunca o belgenin başı küçük bir kartta görünür.
- **Diyagramlar:** Mermaid diyagramı büyütülüp kaydırılabilen bir pencerede açılır, SVG ya da PNG olarak kaydedilir.
- **HTML olarak dışa aktarma:** Ctrl+Shift+E belgeyi resimleri ve stilleriyle tek bir HTML dosyasına yazar.
- **Word'e aktarma:** Dosya menüsünden belgeyi .docx olarak yazar. Başlıklar, listeler, tablolar ve formüller Word'de düzenlenebilir; diyagramlar resim olur.
- **Yazdırma kenar boşlukları** Ayarlar → Okuma bölümünden seçilir.
- WSL klasörlerindeki (`\\wsl$\…`) dosyalar da değişince kendiliğinden yenilenir.

## Gizlilik

MDViewer telemetri içermez: kullanım verisi, hata raporu ya da cihaz kimliği toplamaz ve göndermez. Hesap açmak gerekmez. Belgeleriniz, ayarlarınız, son dosyalar, okuma konumu ve kurtarma taslakları yalnızca bilgisayarınızda durur. Belgelerin eski halleri de uygulamanın kendi veri klasöründe, şifrelenmeden saklanır; bir belgeninkiler Sürüm Geçmişi penceresinden silinebilir.

Uygulama yerel dosyaları çevrimdışı işler. İnternete yalnızca şu durumlarda çıkar:

| Ne zaman | Nereye | Ne gider |
| --- | --- | --- |
| Açılışta güncelleme denetimi ve güncellemenin indirilmesi | GitHub | Yalnızca istek. Ayarlardan kapatılabilir. |
| URL'den belge açma | Yazdığınız GitHub, Gist, GitLab ya da Bitbucket adresi | Yalnızca istek |
| Uzak resim içeren bir belge | Resmin bulunduğu sunucu | Yalnızca istek |
| Web'de arama ya da bir yapay zekâ sağlayıcısına sorma | Seçtiğiniz site; tarayıcınızda açılır | Seçtiğiniz metin |

Her istekte karşı sunucu, her web isteğinde olduğu gibi IP adresinizi görür. Uygulama içinden başka adreslere bağlantı, içerik güvenlik kuralıyla engellidir.

Windows'ta arayüzü Microsoft'un WebView2 bileşeni çizer; onun kendi tanılama ayarları Windows'a aittir ve MDViewer'ın denetiminde değildir.

## Güncellemeler

Güncelleme denetimi her açılışta GitHub üzerindeki kodamelesi/mdV deposuna bakar ve ayarlardan kapatılabilir. Güncellemeler 0.8.2 sürümünden itibaren MDViewer'ın kendi anahtarıyla imzalanır. 0.8.1 ve öncesi bu güncellemeleri otomatik alamaz; bu sürümlerde yeni kurulum paketini bir kez elle kurun.

Ana menüdeki **Yenilikler** her sürümde nelerin değiştiğini listeler. Pencere güncellemeden sonraki ilk açılışta bir kez kendiliğinden açılır.

## Windows üzerinde derleme

Node.js, pnpm 11, Rust stable MSVC, Visual Studio C++ Build Tools, Windows SDK ve WebView2 gerekir. Bu çalışma klasörüne kurulan Rust araçlarını kullanmak için PowerShell oturumunda aşağıdaki satırları çalıştırın. Rust sistemde kuruluysa bu adımı atlayın.

```powershell
$env:CARGO_HOME="$PWD\.tools\cargo"
$env:RUSTUP_HOME="$PWD\.tools\rustup"
$env:Path="$env:CARGO_HOME\bin;$env:Path"
```

```powershell
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm tauri build --bundles nsis
```

Çıktılar `src-tauri/target/release/mdviewer.exe` ve `src-tauri/target/release/bundle/nsis/` altında oluşur. Geliştirme için `pnpm tauri dev` komutunu kullanın.

## Sürüm yayınlama

Sürümler GitHub Actions ile derlenir (`.github/workflows/release.yml`): Windows kurulum paketi ve taşınabilir zip, macOS için evrensel `.dmg`, Linux için AppImage ve `.deb`. Bu bilgisayarda bir şey derlemek gerekmez.

1. Sürüm numarasını `package.json`, `src-tauri/tauri.conf.json` ve `src-tauri/Cargo.toml` dosyalarında aynı yapın.
2. Yenilikler penceresinin metnini `src/lib/changelog.ts` dosyasında listenin başına ekleyin. Bu ikisinden biri eksikse `pnpm test` hata verir ve sürüm çıkmaz.
3. İsterseniz sürüm sayfasının metnini `.github/release-notes/<sürüm>.md` dosyasına yazın; yoksa GitHub commit'lerden üretir.
4. Commit'leyip gönderin, sonra sürümün etiketini gönderin:

```powershell
git tag v0.11.0
git push origin v0.11.0
```

İş akışı testleri çalıştırır, üç platformu derler ve hepsi bitince sürümü dosyalarıyla ve uygulamanın güncelleme için okuduğu `latest.json` ile birlikte yayınlar. Windows ve macOS derlenemezse sürüm çıkmaz; Linux derlenemezse sürüm onsuz çıkar. Actions sekmesinden elle başlatılırsa yalnızca derler ve dosyaları bir hafta saklar.

Aynı çalıştırma `package-manifests` adıyla winget manifestlerini ve Homebrew cask dosyasını da üretir (`scripts/release-manifests.mjs`).

macOS paketi bir Apple geliştirici kimliğiyle değil, yalnızca yerel olarak (ad hoc) imzalanır. Bir Mac üzerinde elle derlemek için: `pnpm tauri build --target universal-apple-darwin --bundles app,dmg`.

### Güncelleme anahtarı

Otomatik güncelleme yalnızca `src-tauri/tauri.conf.json` içindeki açık anahtarın eşi olan özel anahtarla imzalanmış paketleri kabul eder. İş akışı bu anahtarı deponun `TAURI_SIGNING_PRIVATE_KEY` sırrından alır. Depoyu çatallıyorsanız kendi anahtarınızı üretin, `pubkey` alanını değiştirin ve özel anahtarı kendi deponuza sır olarak ekleyin:

```powershell
pnpm tauri signer generate -w $HOME\.tauri\mdviewer.key
gh secret set TAURI_SIGNING_PRIVATE_KEY < $HOME\.tauri\mdviewer.key
```

Özel anahtarı depoya eklemeyin ve yedekleyin. Anahtar kaybolursa kurulu sürümler yeni güncellemeleri kabul etmez.
