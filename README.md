# Güvenç Chess Academy

Bağımsız akademi uygulaması. Satranç Takip kaynaklarına veya veritabanına bağlanmaz.

## Kurulum
Node.js 22, npm install, npm test, npm run build. Statik çıktı dist. Vercel sunucu fonksiyonu /api/status için yalnızca akademi katalog okuma rolüne ait ACADEMY_CATALOG_DATABASE_URL kullanılmalıdır. Ana veritabanı sahibi parolası kullanılmaz.

## Mevcut beta
- 500 ECO kodu ve kaynaktaki yasal açılış varyantları (Lichess CC0).
- Beyaz/siyah öğrenme, ezber ve sınav; yerel repertuar ve varyant bazlı tekrar aralıkları.
- PGN inceleme, hamle sırasına göre ECO eşleştirme. Çoklu oyun ayrıştırma Event başlıklarına dayanır.
- V2.1 tasarımındaki temel eğitim bölümü ve mobil görünüm.

## Henüz etkin değil
Neon Auth uygulama entegrasyonu, dört rol için uçtan uca erişim ve RLS politikaları, Stockfish/AI, Zoom, gerçek ödemeler, bildirimler, yönetim paneli, PWA ve tam otomasyon. Gerçek çocuk verisi toplanmaz. Bu bir pilot beta, tamamlanmış akademi değil.

Kaynak: https://github.com/lichess-org/chess-openings (CC0). Açılış derlemesi 500 farklı ECO kodu yoksa başarısız olur. OPENINGS_SOURCE_REF ile doğrulanmış kaynak commit sabitlenebilir.
