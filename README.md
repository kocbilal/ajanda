# Ajanda

Apple tarzı modern, minimal ve kompakt **günlük ajanda & iş takip uygulaması**.  
**Windows Masaüstü (Electron)**, **Web / iPhone PWA** ve **kendi sunucunda (PHP / CyberPanel) canlı senkronizasyon** desteğiyle çalışır — üçüncü parti bulut servisi veya veritabanı kurulumu gerektirmez.

<p align="center">
  <img src="./docs/preview.png" alt="Ajanda Önizleme" width="520" />
</p>

---

## Hızlı İndirme (Windows)

Geliştirici araçları kurmadan doğrudan kullanmak için **[GitHub Releases](https://github.com/kocbilal/ajanda/releases/latest)** sayfasından indirebilirsin:

- **`Ajanda-Setup-1.1.0.exe`** — Standart Windows kurulum dosyası (Masaüstü ve Başlat Menüsü kısayolu oluşturur).
- **`Ajanda-Portable-1.1.0.exe`** — Kurulumsuz taşınabilir sürüm (çift tıkla, hemen kullan).

---

## Öne Çıkan Özellikler

- **Otomatik Gün Devri & Gecikme Sayacı:** Yeni güne geçildiğinde (gece yarısı uygulama açıkken bile) önceki günlerden tamamlanmamış işler otomatik olarak bugüne aktarılır; kaç gündür geciktiği (`1 gün gecikti`, `4 gün gecikti`) ve aradaki tüm günlerin geçmişi eksiksiz görünür.
- **Son Tarih (Deadline) ve Kalan Süre:** İşlere bitmesi gereken son günü ekleyebilirsin; deadline atanmış işlerde geçen süre yerine **kalan süre** (`5 gün kaldı`, `Yarın son gün`, `Bugün son gün` veya süre geçtiyse `Son tarih 2g geçti`) renk kodlu olarak gösterilir.
- **Tek Tıkla Ertesi Güne Gönder (`→`):** Bugün yapmayacağın maddeleri tek tıkla ertesi güne erteleyerek bugünkü listeni sade tut; geçmişten gelen işlerin orijinal tarihi ve gecikme geçmişi kaybolmaz.
- **Dikey Tarihli İlerleme Zaman Çizelgesi (Timeline):** Her maddenin içine tarihli detay/ilerleme notları eklenebilir; madde genişletildiğinde o işin gün gün ilerleyişi dikey bir zaman çizelgesi olarak görünür.
- **Kompakt Dashboard Widget Modu & Her Zaman Üstte Tut (Pin):** Windows masaüstünde üstteki yukarı/aşağı okla (`D`) uygulama akıcı bir animasyonla 142px'lik minimal bir dashboard çubuğuna küçülür; günlük ilerleme halkası ve en öncelikli görevi anlık takip edebilirsin.
- **Kategoriler & Filtreleme:** Apple renk paletiyle özel kategoriler oluştur, maddeleri renklendir ve gün içinde kategori bazlı filtrele.
- **İleri Tarihli Planlama & Yapılan İş Kaydı:** Hızlı ekleme çubuğundan ileri tarihli işler planlayabilir veya sol daire simgesiyle doğrudan "Yapıldı" kaydı girebilirsin.
- **Günler Arası Gezinme & Spotlight Arama (`Ctrl+K`):** Durum noktalı 7 günlük hafta şeridi, aylık mini takvim (`C`), tüm günlerde/notlarda/kategorilerde anlık arama ve JSON yedekleme.
- **iPhone PWA & Kendi Sunucunda Senkronizasyon:** Tek dosya PHP (`server/api.php`) ile kendi VPS/hosting sunucunda barındır, iPhone Safari'den **Ana Ekrana Ekle** ile tam ekran uygulama olarak kullan ve Windows masaüstü uygulamanla çift yönlü canlı eşitle.

---

## Kurulum ve Çalıştırma

Gereksinimler: **Node.js 20+** ve **pnpm** (veya `npm`).

```bash
git clone https://github.com/kocbilal/ajanda.git
cd ajanda
pnpm install
```

### Windows Masaüstü (Electron)
```bash
# Üretim derlemesi + Windows masaüstü uygulamasını başlat
pnpm desktop:prod

# Geliştirme modu (canlı yenileme)
pnpm desktop

# Kurulabilir Windows .exe / Portable paket üret
pnpm package:win
```

*(Windows'ta derleme sonrası klasördeki `Ajanda-Baslat.vbs` dosyasına çift tıklayarak konsol açmadan doğrudan başlatabilirsin.)*

### Web / PWA Modu
```bash
pnpm dev
```

---

## Kendi Sunucuna Kurulum (CyberPanel / Apache / OpenLiteSpeed + iPhone PWA)

MySQL veya Node.js servisi gerekmez; yalnızca PHP yeterlidir.

1. Self-hosted paketi oluştur:
   ```bash
   pnpm package:selfhost
   ```
2. Oluşan `cyberpanel-paket/` klasörünün içeriğini sunucundaki bir subdomain'e (ör. `https://ajanda.senindomainin.com`) veya alt klasöre yükle.
3. Sunucudaki `config.php` dosyasını açıp `AJANDA_PASSWORD` değerini kendi belirleyeceğin güçlü bir şifreyle değiştir.
4. **iPhone:** Safari'den aç → şifrenle giriş yap → **Paylaş → Ana Ekrana Ekle**.
5. **Windows:** Masaüstü uygulamasında üst bardaki **Bulut** ikonuna tıkla → sunucu adresini ve şifreni gir → **Bağlan ve Eşitle**.

Ayrıntılı adımlar için [server/KURULUM-CYBERPANEL.md](./server/KURULUM-CYBERPANEL.md) dosyasına göz atabilirsin.

---

## Klavye Kısayolları

| Kısayol | İşlev |
| --- | --- |
| `N` veya `/` | Yeni madde ekleme alanına odaklan |
| `←` / `→` | Önceki / Sonraki gün |
| `T` | Bugüne dön |
| `D` | Kompakt Dashboard moduna küçült / genişlet |
| `C` | Aylık mini takvimi aç / kapat |
| `Ctrl + K` | Tüm günlerde ara (Spotlight) |

---

## Lisans

Bu proje [MIT Lisansı](./LICENSE) ile lisanslanmıştır.
