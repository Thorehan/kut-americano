# K22 kod: çizimli emote'lar, tepsi, masada konum kuralı, emote sesi

Tasarım turları (dallar `emote-k22`, `emote-k22-tur2`, `emote-k22-tur3`) ve ISTISARE K22 kararları koda geçirildi:
- Taşçık kahraman; görünüm bugünkü dilde, çıkartma yok.
- Sinir, A seçeneği: "masaya vurur, Of be!"; çarpma anında 1 · Bağırır (dişsiz).
- Emojiler çizimle değişti. Selam, Tebrikler ve Eyvah artık çizimli emote.
- Bol şans, Güzel hamle ve Hadi ama! söz olarak kaldı; emoji süsü kalktı.
- Üzülme için "Ah be…" eklendi.
- Konum kuralı tur 3'teki gibi.
- Emote sesi: "Kısa bir ses olsun". Yalnız fiziksel sesler; oyunun kendi WebAudio koduyla, dosyasız.

Başka bir oyunun karakteri, çizimi ya da sesi kullanılmadı.

## Dosyalar

- `apps/client/src/ui/emoteArt.ts`: taşçık çizimi (`makeEmote`) ve 9 emote.
  - Emotes: Selam, Gülme, Düşünme, Şaşırma, Sinir, Çay, Alkış, Eyvah, Üzülme.
  - Ayrıca: kimlik → çizim eşlemesi, emojisiz söz metinleri, emote kutusu.
- `apps/client/src/ui/emotes.ts`: tepsi.
  - Bugünkü yer ve genişlik (x 548, y 86, 572); 100 px çizimli hücreler (5'li satır, 10'dan fazlaysa 6'lı).
  - Sahibinde Pass tepkileri (şimdilik emoji, adı "Pass").
  - Altta üç söz; 24 px iç boşluk.
  - Taşan süsler (Şaşırma ışığı, Alkış konfetisi) hücre maskesinde.
- `apps/client/src/scenes/TableScene.ts`: `showEmote` → `showArtEmote` + `emoteSpot`.
  - Çizimli emote koltuk başına tek; 0,8 ölçekte büyüyerek gelir, iki döngü oynar, 200 ms'de söner.
  - Sözler ve Pass tepkileri bugünkü krem balonda.
- `apps/client/src/sfx.ts`: `sfx.emote(key, 'a' | 'b')`, emote başına iki aday ses.
  - Kullanıcı seçene kadar `EMOTE_SOUND = 'a'`.
  - Ayarlar'daki ses düğmesine uyar.
- `apps/client/tools/ekran-denetimi/sayfa.js`: yeni durumlar `masa-emote` (dört koltukta emote) ve `masa-emote-tepsi`.

## Kimlikler (protokol değişmedi)

| Kimlik | Bugün | Yeni istemcide |
|---|---|---|
| hi, smile | "Selam! 👋", 😄 | Selam (smile tepside yok; gelen smile da Selam çizilir) |
| laugh · wow · huff · tea | 😂 😮 😤 🍵 | Gülme · Şaşırma · Sinir "Of be!" · Çay |
| congrats · oops | "Tebrikler! 👏" · "Eyvah! 😅" | Alkış "Bravo!" · Eyvah |
| sad | 😢 | Üzülme "Ah be…" |
| luck · nice · hurry | emojili söz | "Bol şans" · "Güzel hamle" · "Hadi ama!" (balon) |
| kardan · kartanesi | ⛄ ❄️ (Pass) | aynen (aynı dille çizim K13 ile) |
| think | yok | Düşünme "Hımmm…" çizimi hazır; çekirdekte kimlik yok, tepside görünmez |

Eski istemci aynı kimlikleri emoji ve söz olarak göstermeye devam eder.

## Konum kuralı

Engeller (6 px pay):
- perler (`meldHits`);
- dört atılan taş yuvası;
- deste + gösterge;
- durum yazısı;
- açık oyun balonları;
- öteki emote'lar.

Kutu 0,8 ölçekte 80 × 106 (söz dahil), masa keçesinin içinde.

Adaylar, sırayla (ilk boş olan seçilir):
- üst rakip: kartın altındaki satır, ortadan dışa;
- yan rakipler: kart hizası, ±60/120, sonra kendi yanındaki köşeler;
- ben: durum yazısının hemen üstündeki satır, ortadan dışa (destedeki kalan sayısı da engel).

Hiçbiri boş değilse emote konuşanın kartının üstünde çıkar.

Örnek masa (tasarımdaki 7 per): üstüne binilen per 0, kartın üstüne düşen 0.

## Görüntüler (çalışan koddan)

| Dosya | İçerik |
|---|---|
| `mas-kareler.jpg` | 9 emote × 4 kare (0,05 · 0,3 · 0,6 · 0,85) |
| `mas-masa.jpg`, `tel-masa.jpg` | dört koltukta emote, boş masa |
| `mas-konum.jpg`, `tel-konum.jpg` | 7 perli masada konum kuralı |
| `mas-tepsi.jpg`, `tel-tepsi.jpg` | tepsi |

`mas` 1280 × 720, `tel` 812 × 375 @3.

## Ölçüm

`masa-emote` ve `masa-emote-tepsi` durumları, masaüstü-720 + iPhone SE:
- açılamadı 0, kesilme 0, bindirme 0, ortalama 0, küçük yazı 0, iç boşluk 0, dul satır 0, kontur 0;
- dokunma 33: 30'u masa-tekli'deki bilinen masa öğeleri (yeni durum olduğu için "yeni" sayıldı); 3'ü tepsideki söz düğmeleri, telefonda 37,5 CSS px (bugünkü tepsideki 64 px'lik söz düğmeleri de 40 CSS px'ti).

## Açık

- Ses seçimi: emote başına a ya da b (`EMOTE_SOUND`; dinleme sayfası depo dışında).
- `think` (Düşünme) kimliği çekirdeğe eklenmeli (çekirdek sohbeti; sunucu bilinmeyen kimliği düşürür).
- Ayrıca kimlik metinlerinden emoji kaldırılabilir (bugün istemci kendi emojisiz metnini gösteriyor).
- Pass tepkilerinin çizimi (K13 ile).
- Masadaki ifade düğmesi hâlâ 😊 emojisi; değiştirilmedi (ayrı karar).
