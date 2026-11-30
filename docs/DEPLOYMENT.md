# Yayınlama ve medya hazırlığı

## Statik site

- Wrangler statik varlık dizini: `./public`
- Giriş dosyası: `public/index.html`
- Kaynak geliştirme kopyası: `index.html`
- Her sürümde iki HTML kopyasını eşitleyin.
- Yayın sonrası ana sayfayı masaüstü ve mobil tarayıcıda açın; arama, filtre, sıralama, kişisel liste, detay penceresi ve Escape davranışını kontrol edin.

## Video yayınlamadan önce

1. Hak sahibinden yeniden dağıtım ve gerekiyorsa ticari kullanım iznini doğrulayın.
2. Video, poster, altyazı ve müzik haklarını ayrı ayrı kontrol edin.
3. Medyayı yetkili R2 bucket veya Cloudflare Stream hesabına aktarın.
4. Gerekli CORS, erişim politikası, alan adı ve cache ayarlarını yapılandırın.
5. MP4/HLS akışını iOS Safari, Android Chrome ve masaüstü tarayıcılarda test edin.
6. Ancak test ve barındırma doğrulaması tamamlandığında katalog kaydında `hostedByZevora` ve `playbackVerified` alanlarını etkinleştirin.

Bu depoda şu anda R2 veya Stream binding'i tanımlı değildir. Cloudflare hesabı/bucket erişimi olmadan medya aktarımı veya canlı yayın doğrulaması yapılmış kabul edilmemelidir.
