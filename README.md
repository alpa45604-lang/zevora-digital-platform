# ZEVORA — Bağımsız Dijital Sinema

ZEVORA, bağımsız filmleri ve belgeselleri lisans, kaynak ve yayın durumu şeffaflığıyla keşfetmek için tasarlanmış hafif, mobil uyumlu bir sinema arayüzüdür.

## Özellikler

- Film, dizi ve belgesel türlerine göre katalog filtreleme
- Başlık, yıl, tür, dil ve açıklama içinde anlık arama
- Öne çıkanlar, yıl ve alfabetik sıralama
- Tarayıcıda saklanan kişisel izleme/keşif listesi
- Her yapım için ayrıntı penceresi, lisans kanıtı ve kaynak bağlantıları
- Oynatma hakkı, ZEVORA barındırması ve gerçek cihaz testi tamamlanmadan içeriği izlenebilir göstermeyen yayın güvenliği
- Klavye erişimi: `Ctrl/⌘ + K` aramayı açar; `Esc` açık pencereleri kapatır

## Çalıştırma

Proje bağımlılıksız statik HTML/CSS/JavaScript olarak hazırlanmıştır.

1. Depoyu klonlayın.
2. `index.html` dosyasını tarayıcıda açın veya yerel bir statik sunucu kullanın.
3. Cloudflare Pages/Workers dağıtımında `public/` klasörünü statik varlık dizini olarak kullanın.

Cloudflare Wrangler yapılandırması `wrangler.jsonc` içindedir.

## Yayınlama ve medya durumu

Bu depo, katalog arayüzünü ve lisans/kaynak kayıtlarını içerir. Wrangler yapılandırmasında `MEDIA` → `zevora-media` R2 binding'i tanımlıdır; Worker multipart yükleme, metadata kaydı ve HTTP Range destekli doğrudan video akışı sağlar. Ancak Cloudflare hesabında bucket'ın gerçekten oluşturulduğu, erişim secrets'larının geçerli olduğu veya herhangi bir filmin R2'ye yüklendiği bu depodan tek başına doğrulanamaz. HLS paketleme ve uçtan uca gerçek cihaz testleri tamamlanmamıştır. Bu nedenle `playbackVerified` ve `hostedByZevora` alanları yalnızca ilgili doğrulamalar gerçekten tamamlandığında `true` yapılmalıdır.

Harici kaynak bağlantısı, ZEVORA tarafından barındırılan veya oynatılması test edilmiş içerik anlamına gelmez. Her eserin lisans ve atıf koşulları kendi kayıtlarında gösterilir.

## Katalog verisi

Katalog şu an `index.html` içindeki `catalog` dizisinde tutulur. `public/index.html`, Cloudflare'ın yapılandırılmış statik yayın kopyasıdır; katalog veya arayüz değişikliklerinde iki dosyayı birlikte güncelleyin.

## Katkı ilkeleri

- Lisans, hak sahibi, doğrudan tam eser kaynağı ve atıf bilgisi belgelenmeden eser eklemeyin.
- NC lisanslı içeriği ticari kullanımla uyumluymuş gibi sunmayın.
- Film, poster, müzik ve altyazı haklarını ayrı değerlendirin.
- Kaynak dosyası mevcut diye oynatma testi tamamlandı işaretlemeyin.
- Kişisel liste yalnızca kullanıcının tarayıcısında `localStorage` ile saklanır; hesaplar arasında senkronize edilmez.
