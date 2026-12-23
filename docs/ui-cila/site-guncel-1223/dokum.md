# Site dökümü: oyunda canlı olanlarla karşılaştırma (2026-12-23, e9124d3)

Durum taban siteye göredir (8089d93). "Aday": `site-guncel-1223` dalında ne yapıldı.

| Sayfa | Konu | Durum | Aday | Kaynak |
|---|---|---|---|---|
| Ana sayfa | Tanıtım ve oynama yolları | doğru | değişmedi | `MenuScene.ts` |
| Nasıl oynanır | Kurallar, süre, istek, işlek, bitiş | doğru | değişmedi | `game.ts`, `bot.ts` |
| Eller | 15 el, Çift Eli, Elden Bitme, özel eller | doğru | değişmedi | `contracts.ts`, `custom.ts` |
| Eller | "Hızlı oyun" adı | **eski** (oyunda bu ad yok) | "Botlarla oynarken" oldu | `MenuScene.ts:1560,917` |
| Puan | Bitiş, katlar, cezalar, Çift Eli | doğru | değişmedi | `game.ts` |
| Puan | El sonu tablosundaki ceza satırları | **eksik** | eklendi | `finishPlan.ts:24-31` |
| Okey ve yanlışlar | Okey, sahte okey, 12-13-1 | doğru | değişmedi | `melds.ts` |
| Eşli | Takım puanı, durdurma | doğru | değişmedi | `game.ts`, `pause.ts` |
| Terimler | Pot, Masa seviyesi, KP | doğru | değişmedi | `masa.ts`, `room.ts` |
| Ne var, ne yok | Kısa liste | doğru | değişmedi | `game.ts` |
| Sorular | Masa kilidi, pot, hediyeler, okey ödülü, çift okey rozeti | doğru | değişmedi | `masa.ts`, `gifts.ts`, `ciftOkey.ts` |
| Sorular | Online Maç türleri, maçtan çıkma, kopma | **eksik** | 3 soru | `match.ts`, `TableScene.ts:7669`, `room.ts:545` |
| Sorular | Oda, arkadaş ekleme, davet ödülü | **eksik** | 3 soru, yeni bölüm | `social.ts`, `referral.ts`, `presence.ts` |
| Sorular | Öner, per kaldırma, okeyin ucu, yakından bakma, ceza satırları, ifadeler | **eksik** | 6 soru | `TableScene.ts`, `kurallar.ts`, `emotes.ts` |
| Sorular | Öğretici, internetsiz oyun | **eksik** | 2 soru | `tutorial.ts`, `offlineKp.ts` |
| Sorular | Oyun sonu KP, günlük ödül, görevler, rozetler | **eksik** | 4 soru | `profile.ts`, `progress.ts` |
| Sorular | Mağaza, 14 yeni ıstaka, setler | **eksik** | 4 soru + tablo, yeni bölüm | `profile.ts` THEMES, SETS |

## Bilerek yazılmayanlar

| Konu | Neden |
|---|---|
| Küt Pass | İlk ay 1 Ocak 2027'de başlıyor; bugün yalnız tanıtım kartı var (`pass.ts` PASS_SCHEDULE) |
| KP Al | Satın alma kapalı, düğmeler "Yakında" (`ui/kpAl.ts`) |
| İlerlemeni koru, misafir kuralı | Kapalı; metinleri ayrı hazırlık dalında |
| Davet, internetsiz oyun ve benzeri sınırların sayıları | Koruma sayısı |
