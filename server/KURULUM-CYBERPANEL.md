# CyberPanel (Hostinger VPS) Kurulum Rehberi

Ajanda'yı kendi sunucuna kurup **Windows Masaüstü + iPhone (PWA)** arasında canlı eşitlemek için yalnızca 4 adım yeterlidir (Node.js servisi veya MySQL veritabanı gerekmez; tek başına PHP ile çalışır).

---

## Adım 1 — Subdomain (veya Alt Klasör) Aç
- **Önerilen (Subdomain):** CyberPanel'de `Websites → Create Domain` (veya `Add Domain`) ile örneğin `ajanda.senindomainin.com` oluştur ve `SSL → Manage SSL` kısmından ücretsiz SSL'i aktif et.
- **Alternatif (Alt Klasör):** Mevcut bir sitenin `public_html/ajanda/` klasörünü de doğrudan kullanabilirsin (`https://senindomainin.com/ajanda`).

## Adım 2 — Dosyaları Yükle
1. `ajanda-cyberpanel.zip` dosyasını CyberPanel **File Manager** üzerinden `public_html` (veya `public_html/ajanda`) içine yükle ve **Extract (Çıkart)** de.
2. Yüklenen dosyalar arasında `index.html`, `api.php`, `config.php`, `.htaccess`, `manifest.json` ve `assets/` klasörü bulunacaktır.

## Adım 3 — Şifreni Belirle
1. CyberPanel File Manager'da `config.php` dosyasını aç (**Edit**).
2. `define('AJANDA_PASSWORD', 'Ajanda2026!');` satırındaki şifreyi kendi belirleyeceğin güçlü bir şifreyle değiştirip kaydet.
3. *(İsteğe bağlı kontrol)* Tarayıcıdan `https://ajanda.senindomainin.com/api.php?action=ping` adresine gir — `{"ok":true,"app":"ajanda"...}` görüyorsan sunucu hazır!

## Adım 4 — iPhone ve Windows'u Bağla
- **iPhone'da:**
  1. Safari'den `https://ajanda.senindomainin.com` adresini aç ve şifrenle giriş yap.
  2. Safari'nin altındaki **Paylaş** butonuna bas → **Ana Ekrana Ekle** → **Ekle**.
  3. Artık iPhone ana ekranında tam ekran, Apple tarzı gerçek bir Ajanda uygulaman var!
- **Windows Masaüstü Uygulamasında:**
  1. Mevcut `Ajanda.lnk` uygulamanı aç.
  2. Üst bardaki **Bulut / Senkronizasyon** ikonuna tıkla.
  3. Sunucu adresi olarak `https://ajanda.senindomainin.com` ve belirlediğin şifreyi gir → **Bağlan ve Eşitle**.
  4. Mevcut tüm Windows görevlerin anında sunucuya aktarılır ve iPhone'unda canlı görünür!
