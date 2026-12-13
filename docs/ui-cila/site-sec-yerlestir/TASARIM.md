# N36: taşla oynanış, "seç → yerleştir" (tasarım notu)

Kullanıcının isteği: "sitede taşlar ellenebilir olsun, buton ile clicker oynanış var, perleri seçmek ve masaya yerleştirme gibi mekanikler gelsin".

## İlke
- Sahnede asıl oynanış taşla yapılır. Kontrol kutusundaki düğme yedektir: betik yoksa, hareketi azalt açıksa ya da taşla uğraşmak istemeyen için.
- Oyundaki gibi önce per seçilir (taşlar tek tek kalkar), sonra yere konur.
- Yanlış seçim cezalandırılmaz: taş hafifçe sallanır, ipucu satırı ne yapılacağını söyler.
- Her dokunuş görünür bir cevap alır: kalkma, parlama, sallanma, sayaç.

## Okeyle bitiş, 2. adım ("Sarı 7 geldi")
1. Istakada sarı 5, 6, 7 ve okey var. İpucu: "Sarı 5, 6 ve 7'ye dokunup seç, sonra yere koy."
2. Dokunulan taş kalkar ve altın ışıkla parlar. İpucu sayar: "1 taş seçtin, 2 taş daha."
3. Okeye dokunulursa okey sallanır. İpucu: "Okeyi sona sakla: sarı 5, 6 ve 7'yi seç." (Okey 3. adımda son taş olarak ortaya vurulacak.)
4. Seçili taşa yeniden dokunmak seçimi kaldırır.
5. Üç taş seçilince yerdeki kesik çizgili alan yanar. İpucu: "Seri hazır: yere sürükle ya da yere dokun."
6. Seçili taşlardan birini tutup sürüklemek üçünü birlikte taşır. Yere bırakınca ya da yerdeki alana dokununca seri yere kayar ve sahne 3. adıma geçer.
7. Yanlış yere bırakılan taşlar ıstakaya döner; seçim durur.

## Görsel ağırlık (betik çalışırken, sürüklemeli adımlarda: 1–3)
- İpucu satırı başlığın hemen altına çıkar, büyür (16 px, altın).
- İleri düğmesi (ör. "Seriyi diz") ikincil görünüme geçer: altın dolgu yerine çerçeveli. Yerinde durur ve çalışır.
- Betik yoksa ya da hareketi azalt açıksa her şey bugünkü gibi: altın düğme, ipucu yok.

## Sonra (kullanıcının telefon denemesinden ve bu denemenin onayından sonra)
- 1. adım: desteye dokununca taş gelir, ıstakada yerini seçerek bırakılır.
- 3. adım: okey seçilir ve ortaya vurulur.
- Kısım 3'ün dört sahnesi aynı dille: per seçme, işleme (seçili taşı yerdeki pere bırakma), okeyi alma.
