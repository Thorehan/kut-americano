# §61 Faz B — davet ödülü (davet eden +200 KP, gelen +100 KP)

Dal: `davet-odulu` (ec9f0e8 üstünde). Yayın yok; Worker ve site birlikte çıkmalı.

## Kural (sunucuda doğrulanır)

- Gelen: hesabı en çok 7 günlük, `?davet=KOD` ile açar → `POST /v1/referral/claim`. İkisi arkadaş olur,
  davet edende "bekleyen" kayıt açılır. Bir hesap yalnız bir kez davetle gelir; kendi kodu olmaz.
- Online oyun sayımı sunucuda: oda oyunu bitince (`Room.onGameOver`, oyun başına bir kez) her doğrulanmış
  hesabın `referral.online` sayacı artar. İstemci bildirimi yok.
- Gelen 3 online oyunu bitirince davet edene sorulur. Davet eden şartları: hesap ≥ 7 gün ve kendisi
  ≥ 3 online oyun; ayda en çok 10 (UTC ay), toplamda 50, aynı IP özetinden ayda 2. Şart tutmazsa ödül
  bekler, gelen sonraki oyunlarında 60 gün boyunca yeniden dener; sonra düşer. Aynı davet iki kez ödenmez.
- Ödül hesaba "grant" olarak yazılır; istemci `GET /v1/profile` → `grants` ile alır, bir kez uygular,
  `POST /v1/referral/ack` ile siler. Ham IP saklanmaz (sha256 özetinin ilk 16 hanesi).

## Görüntüler (gerçek koddan, yerel Node sunucusu; 812 ve 1280)

| Dosya | Ne |
|---|---|
| `d61b-1-gelen-serit` | Davetle gelen yeni oyuncu: HOŞ GELDİN altında şerit (10 sn ya da dokununca kapanır) |
| `d61b-2-gelen-ekle` | Gelenin Ekle sekmesi: "… seni davet etti · 0/3 online oyun · bitince sen +100 KP" |
| `d61b-3-davet-eden-yeni` | Davet eden, henüz hakkı yok: "Ödüller sen 3 online oyun bitirince açılır (hesap en az 7 günlük) · 1 davet 3 oyun bekliyor" |
| `d61b-4-odul-banner` | Ödül geldiğinde üst bant "DAVET ÖDÜLÜ · +200 KP" (günlük ödül penceresiyle aynı anda) |
| `d61b-5-davet-eden-hakli` | Hakkı açık davet eden: "Bu ay 3 davet tamamlandı · 7 hak kaldı · 2 davet 3 oyun bekliyor" |

4 ve 5'te sunucu yanıtı sayfada değiştirildi (Node sunucusunda 7 günlük hesap ve 3 oyun beklenemedi):
ödül kaydı ve sayaçlar elle verildi; çizen kod gerçek. 1–3 tamamen gerçek akış. Davet edenin adı
görüntülerde "Oyuncu 52416" (betikle açılan hesabın sunucu kartı).

## Test

- core 303/303 (davet 8 + oda bitişi 3 yeni), sunucu 14/14 (WS ile gerçek oyun → sayaç 1, hesap kimliği
  istemciye sızmıyor), yerel workerd 25 kontrol (`apps/worker/test-local-61b.mjs`), tsc temiz, istemci build temiz.
- Workerd'de gerçek oda oyunu → `gameDone` zinciri oynanmadı; yerel giriş noktasındaki elle rota ve Node
  sunucusundaki eşdeğer kablolama ile denendi.
