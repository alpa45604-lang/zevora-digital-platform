# ZEVORA yayınlama, özel yönetim ve medya depolama

## Otomatik yayın
- Worker giriş dosyası: `src/index.js`
- Statik dosyalar: `public/`
- Ana sayfa: `public/index.html` (kök `index.html` geliştirme kopyasıdır)
- GitHub Actions `main` dalındaki site, Worker ve yapılandırma değişikliklerini Cloudflare'a gönderir.

## Gerekli GitHub Actions secrets
GitHub → Settings → Secrets and variables → Actions bölümünde:
- `CLOUDFLARE_API_TOKEN`: Workers Scripts:Edit, Workers R2 Storage:Edit ve gerekli hesap erişimleri olan API token.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare hesap kimliği.

Token'ı kaynak koda veya sohbete yazmayın.

## Özel yönetici erişimi (zorunlu)
Yönetim ekranı `/admin`, API ise `/api/admin/*` yolundadır. Yalnızca tek e-posta hesabına izin verin:
1. Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted.
2. Alan adınızda `/admin*` ve `/api/admin/*` yollarını koruyan Access uygulaması/politikası oluşturun.
3. Allow politikasına yalnızca sizin e-posta adresinizi ekleyin. Herkese açık erişim veya geniş e-posta alan adı kuralı kullanmayın.
4. Uygulamanın Audience (AUD) değerini kopyalayın. Team domain değerini `<team>.cloudflareaccess.com` biçiminde alın.
5. Cloudflare Worker → Settings → Variables and Secrets bölümünde şu değişkenleri tanımlayın:
   - `CF_ACCESS_TEAM_DOMAIN` = ör. `ornek.cloudflareaccess.com` (https olmadan)
   - `CF_ACCESS_AUD` = Access uygulamasının AUD değeri
   - `ADMIN_EMAIL` = yalnızca sizin giriş e-posta adresiniz
6. Deploy tamamlandıktan sonra gizli pencerede `/admin` adresini açın; sadece izinli e-posta ile giriş yapıldığını test edin.

Worker ayrıca Cloudflare Access JWT imzasını, issuer, audience, süre ve `ADMIN_EMAIL` eşleşmesini sunucu tarafında doğrular. Yalnızca arayüzü gizlemek güvenlik olarak kabul edilmez.

## R2 medya deposu
- Wrangler binding: `MEDIA` → `zevora-media`.
- Workflow bucket'ı oluşturmaya çalışır; token'da R2 izinleri yoksa Cloudflare Dashboard → R2 → Create bucket ile `zevora-media` adında oluşturun.
- Yüklenen dosyalar R2'de, metadata kayıtları `meta/` altında tutulur.
- Video akışı `/media/{id}` üzerinden Range isteklerini destekler; böylece mobil tarayıcıda ileri/geri sarma çalışabilir.
- Yükleme akışı R2 multipart kullanır: 10 MB parçalar halinde, tek dosyada 80 GB'a kadar yükleme desteklenir. Büyük dosyalarda telefonun bağlantısının kesilmemesi için stabil Wi‑Fi önerilir.
- Video dosyası herkese açık katalogda yayınlanır. Özel yönetim paneli ve yükleme/silme API'si Access ile korunur.

## Telefonundan yükleme
1. Siteyi aç ve Yönetim paneline gir.
2. Telefonundaki MP4, WebM, OGG veya MOV dosyasını seç.
3. Başlık, tür, dil, açıklama, hak sahibi ve lisans/yayın izni bilgilerini doldur.
4. İçeriği yayınlama hakkın olduğunu onayla ve yükle.
5. Yükleme tamamlanınca ana katalogda görünür; video kartından oynatmayı test et.

## Yayın öncesi kontrol
- Yetkisiz e-posta ile `/admin` ve `/api/admin/media` erişiminin reddedildiğini doğrulayın.
- Yetkili hesapla küçük bir test videosu yükleyin, mobil Safari/Chrome'da oynatın ve ileri/geri sarın.
- Yüklenen dosyayı yönetim panelinden silmeyi test edin.
- Film, poster, altyazı ve müzik haklarını ayrı ayrı doğrulayın. Yalnızca dosyayı telefonda bulundurmak yayın hakkı vermez.
