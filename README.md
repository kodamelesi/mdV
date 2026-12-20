# MDViewer

Windows x64 için Markdown okuyucu ve düzenleyici. [MDHero 0.2.12](https://github.com/vaibhav-kakde-in/mdhero/commit/40c1f19) kaynak koduna dayanır. Telif hakkı © 2026 Vaibhav Kakde. [MIT lisansı](LICENSE) geçerlidir.

## Kullanım

`dist/MDViewer.exe` doğrudan çalışır. Windows dosya ilişkilendirmeleri için `dist/MDViewer_0.8.2_x64-setup.exe` paketini kullanın. WebView2 Runtime gerekir. İlk açılışta Türkçe seçilebilir. Dil tercihini daha sonra Ayarlar menüsünden değiştirebilirsiniz.

Yerel dosyaları sürükleyip bırakabilir, Ctrl+O ile açabilir veya komut satırında ilk parametre olarak verebilirsiniz. Ctrl+E düzenlemeye geçer, Ctrl+S kaydeder. Bölünmüş görünümde canlı önizlemeyi sağa veya sola alabilirsiniz. PDF oluşturmak için yazdırma penceresinde Microsoft Print to PDF seçin.

Uygulama yerel dosyaları çevrimdışı işler. URL açma, uzak resimler ve seçili metni bir yapay zekâ sağlayıcısına gönderme ağ erişimi kullanabilir. Güncelleme denetimi GitHub üzerindeki kodamelesi/mdV deposuna yöneliktir ve ayarlardan kapatılabilir. Bu uyarlama için imzalı güncelleme yayımlanmadı. Dağıtımdan önce Tauri güncelleme anahtarını kendi açık anahtarınızla değiştirin ve imzalı sürüm altyapısını yapılandırın.

## Belge içinde gezinme

Bir belge açıkken **Dosyalar** düğmesi soldaki ağacı açar. İlk dizin belgenin bulunduğu klasördür. Klasör simgesinden farklı bir kök seçebilir, yukarı okla üst dizine çıkabilirsiniz. Yalnızca kendisinde veya alt dizinlerinde Markdown belgesi bulunan klasörler listelenir. Ağaç Markdown ve desteklenen metin dosyalarını gösterir. Noktayla başlayan öğeler ve sembolik bağlantılar atlanır.

**Başlıklar** sağdaki belge dizinini açar. Okurken başlığa, düzenlerken ilgili satıra götürür. Panel genişliğini sol kenarından sürükleyerek değiştirebilirsiniz. Dar pencerelerde paneller belgenin üzerinde açılır. **…** menüsünde kaynak görünümü, yapıştırma, URL açma, kopyalama, PDF ve ayarlar bulunur.

Windows'ta sol üstteki **☰** düğmesi temayla uyumlu ana menüyü açar. Ok tuşlarıyla bölümler ve komutlar arasında geçiş yapabilir, Enter ile seçebilir ve Esc ile menüyü kapatabilirsiniz. Pencereyi taşımak için üst çubuğun boş alanından sürükleyin. Aynı alana çift tıklayarak pencereyi büyütün veya eski boyutuna döndürün.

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
