<div align="center">

<img src="src/lib/assets/mark.svg" width="88" alt="">

# MDViewer

Windows ve macOS için Markdown okuyucu ve düzenleyici.

[![Release](https://img.shields.io/github/v/release/kodamelesi/mdV?style=flat-square)](https://github.com/kodamelesi/mdV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kodamelesi/mdV/total?style=flat-square)](https://github.com/kodamelesi/mdV/releases)
[![License](https://img.shields.io/github/license/kodamelesi/mdV?style=flat-square)](LICENSE)
![Windows](https://img.shields.io/badge/Windows-x64-blue?style=flat-square)
![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-lightgrey?style=flat-square&logo=apple)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri)](https://tauri.app)

[English](README.en.md) · **Türkçe**

**[Son sürümü indir](https://github.com/kodamelesi/mdV/releases/latest)**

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
</table>

## İndirme

Son sürüm [Releases](https://github.com/kodamelesi/mdV/releases/latest) sayfasındadır.

- `MDViewer_<sürüm>_x64-setup.exe` uygulamayı kurar ve `.md`, `.markdown`, `.mdown`, `.mkd` dosyalarını MDViewer ile ilişkilendirir.
- `MDViewer-portable.zip` kurulum gerektirmez; içindeki `MDViewer.exe` doğrudan çalışır.
- `MDViewer_<sürüm>_macos-universal.dmg` macOS içindir (Apple Silicon ve Intel). Açıp MDViewer'ı Uygulamalar klasörüne sürükleyin.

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

## Notlarla çalışma

- **Geri bağlantılar:** Başlıklar paneli, açık belgeye bağlantı veren diğer belgeleri de listeler.
- **Klasörde arama:** Ctrl+Shift+H klasördeki bütün belgelerde arar ve sonucu bulunduğu satırda açar.
- **Etiketler:** `#etiket` ve ön bilgideki `tags:` tıklanabilir; tıklamak o etiketi klasörde arar. Belge ağı etiketlere göre süzülebilir.
- **Görevler:** önizlemedeki onay kutularına tıklamak dosyadaki `- [ ]` satırını değiştirir.
- **Resim yapıştırma:** düzenleyiciye yapıştırılan resim belgenin yanındaki `images/` klasörüne kaydedilir ve bağlantısı eklenir.
- **Bağlantı önizlemesi:** başka bir belgeye giden bağlantının üzerinde durunca o belgenin başı küçük bir kartta görünür.
- **Diyagramlar:** Mermaid diyagramı büyütülüp kaydırılabilen bir pencerede açılır, SVG ya da PNG olarak kaydedilir.
- **HTML olarak dışa aktarma:** Ctrl+Shift+E belgeyi resimleri ve stilleriyle tek bir HTML dosyasına yazar.
- **Yazdırma kenar boşlukları** Ayarlar → Okuma bölümünden seçilir.
- WSL klasörlerindeki (`\\wsl$\…`) dosyalar da değişince kendiliğinden yenilenir.

## Gizlilik ve güncellemeler

Uygulama yerel dosyaları çevrimdışı işler. URL açma, uzak resimler ve seçili metni bir yapay zekâ sağlayıcısına gönderme ağ erişimi kullanabilir.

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

## macOS için derleme

macOS sürümü GitHub Actions ile derlenir (`.github/workflows/macos.yml`). Bir sürüm yayınlandığında kendiliğinden çalışır; evrensel `.dmg` dosyasını ve güncelleme paketini sürüme ekler, `latest.json` dosyasına macOS girişlerini yazar. Actions sekmesinden elle de başlatılabilir. Güncelleme paketinin imzalanması için depoda `TAURI_SIGNING_PRIVATE_KEY` sırrı bulunmalıdır; yoksa yalnızca `.dmg` üretilir.

Bir Mac üzerinde elle derlemek için: `pnpm tauri build --target universal-apple-darwin --bundles app,dmg`.

## İmzalı sürüm yayınlama

Otomatik güncelleme yalnızca `src-tauri/tauri.conf.json` içindeki açık anahtarın eşi olan özel anahtarla imzalanmış paketleri kabul eder. Depoyu çatallıyorsanız kendi anahtarınızı üretin ve `pubkey` alanını değiştirin:

```powershell
pnpm tauri signer generate -w $HOME\.tauri\mdviewer.key
```

Sürüm numarası `package.json`, `src-tauri/tauri.conf.json` ve `src-tauri/Cargo.toml` dosyalarında aynı olmalıdır. Yenilikler penceresinin metni `src/lib/changelog.ts` dosyasındadır; yeni sürümün notlarını listenin başına ekleyin. Bu ikisinden biri eksikse `pnpm test` hata verir. İmzalı derleme için özel anahtarı ortam değişkeniyle verin:

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content $HOME\.tauri\mdviewer.key -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
pnpm tauri build --bundles nsis --config src-tauri/tauri.release.conf.json
```

Derleme kurulum paketinin yanına bir `.sig` dosyası yazar. Uygulama güncellemeyi son sürümdeki `latest.json` dosyasından okur; Tauri bu dosyayı üretmez, sürüme elle eklenir:

```json
{
  "version": "0.8.2",
  "pub_date": "2026-12-20T00:19:47Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<.sig dosyasının içeriği>",
      "url": "https://github.com/kodamelesi/mdV/releases/download/v0.8.2/MDViewer_0.8.2_x64-setup.exe"
    }
  }
}
```

Özel anahtarı depoya eklemeyin ve yedekleyin. Anahtar kaybolursa kurulu sürümler yeni güncellemeleri kabul etmez.
