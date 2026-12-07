# Küt: Kural Okey — Giriş Sistemi: KVKK Aydınlatma Metni Taslağı ve Hukukçuya Sorular

Durum: TASLAK. Hukuki görüş değildir. Yayından önce bir hukukçu gözden geçirmelidir.
Hazırlanma tarihi: 2026-12-07

## 1. Giriş

**Amaç.** "Küt: Kural Okey" tarayıcı oyununun giriş sistemi (misafir hesap ve isteğe bağlı "Hesabını Koru") için iki şey hazırladık:

1. Oyuncuya gösterilecek aydınlatma metni taslağı (Bölüm 2).
2. Hukukçuya sorulacak sorular (Bölüm 3).

**Kapsam.** Metin yalnız sistemin bugünkü gerçek davranışını anlatır. Fazlasını vaat etmez. Reklam ve uygulama içi satın alma bu metnin dışındadır. Soru listesinde bir madde olarak yer alır.

**Taslak olduğu.** Bu belgede hukuki kesinlik iddia edilmez. Emin olmadığımız her nokta "hukukçuya sorulacak" diye işaretlidir. Köşeli parantezli alanlar (`[...]`) henüz doldurulmamış yer tutucudur (Bölüm 4).

**Madde numaraları.** Yalnız 6698 sayılı Kanun'un resmî metninden (mevzuat.gov.tr, güncel birleştirilmiş metin) doğrulanan numaralar yazılmıştır. Kaynaklar belgenin sonundadır. Yönetmelik ve Kurul kararı numaraları doğrulanamadığı için yazılmamıştır.

---

## 2. Aydınlatma metni taslağı

### 2.1 Kısa sürüm (oyun içinde tek ekran)

> **Verilerin nasıl kullanılıyor?**
> Küt'te misafir olarak oynayabilirsin. Bunun için sunucuda rastgele bir hesap kimliği, oyun profilin (puan, seviye, rozet, ayarlar), oyun adın ve arkadaş listen tutulur. Oyun adın, seviyen ve rozetin diğer oyunculara görünür. "Hesabını Koru"yu seçersen e-posta adresin ve gizli kullanıcı adın da kaydedilir. E-postanı yalnız doğrulama kodu, parola sıfırlama, kullanıcı adı hatırlatma ve güvenlik bildirimi için kullanırız. Reklam e-postası göndermeyiz. Verilerin yurt dışındaki sunucularda (Cloudflare) işlenebilir. Hesabını istediğin an "Hesabı Sil" ile silebilirsin. Veri sorumlusu: [VERİ SORUMLUSU ADI]. Başvuru: [BAŞVURU E-POSTASI]. Ayrıntılar için "Aydınlatma Metni"ne dokun.

Not (hukukçuya sorulacak): Kısa sürümün tek başına yeterli olup olmadığı, "tam metne bağlantı" yönteminin kabul edilip edilmediği. Bkz. Soru 10.

### 2.2 Tam metin

**Küt: Kural Okey — Kişisel Verilerin Korunması Hakkında Aydınlatma Metni (TASLAK)**

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 10. maddesi kapsamında hazırlanmıştır.

#### a) Veri sorumlusu (md. 10, birinci fıkra, a bendi)

Veri sorumlusu: [VERİ SORUMLUSU ADI]
Adres: [ADRES]
Başvuru e-postası: [BAŞVURU E-POSTASI]

Hukukçuya sorulacak: Veri sorumlusunun gerçek kişi mi şirket mi olacağı. Bkz. Soru 5.

#### b) Hangi verileri işliyoruz?

**Misafir hesapta (kayıt gerekmez, e-posta istenmez):**

- Rastgele oluşturulan hesap kimliği.
- Cihazındaki anahtarın SHA-256 özeti. Anahtarın kendisini değil, özetini saklarız.
- Oyun profilin: puan/KP, seviye, rozetler, kozmetikler, ayarlar.
- Oyun adın (görünen ve benzersiz).
- Arkadaş listen ve arkadaşlık isteklerin.
- Herkese açık oyuncu kartın: oyun adın, seviyen, rozetin.

**"Hesabını Koru" seçersen (isteğe bağlı) ek olarak:**

- Kullanıcı adı. Gizlidir. Yalnız girişte kullanılır. Başkalarına gösterilmez.
- E-posta adresi. Zorunludur. 6 haneli kodla doğrulanır.
- Parola. Düz parola saklanmaz ve kayda geçirilmez. Sunucuda PBKDF2-SHA256 (100.000 tekrar), rastgele tuz ve gizli bir sunucu anahtarıyla HMAC uygulanmış hâliyle tutulur.

**Oturum bilgileri (her giriş için):**

- Oturum anahtarının özeti (anahtarın kendisi değil).
- Cihaz etiketi ("Android · Chrome" gibi tarayıcı ve işletim sistemi adı).
- Oluşturulma ve son görülme zamanı.
- Oturum 180 gün kullanılmazsa düşer. "Bu cihazdan çık" ve "bütün cihazlardan çık" seçenekleri vardır.

**IP adresi:** Kötüye kullanımı sınırlamak için IP adresin yalnız bellekte geçici bir sayaçta kullanılır. Kalıcı olarak yazılmaz. Altyapı sağlayıcımızın (Cloudflare) kendi günlükleri ayrıca olabilir. Bu konunun ayrıntısı hukukçuya sorulacak (Soru 8).

**Yaş:** Yaşını sormuyoruz. Oyuncular arasında 18 yaşından küçükler olabilir. Hukukçuya sorulacak (Soru 4).

#### c) İşleme amaçları (md. 10, birinci fıkra, b bendi)

- Oyunu sunmak: profilini, puanını, seviyeni, rozetlerini ve ayarlarını saklamak; arkadaş özelliklerini çalıştırmak; oyun adını ve oyuncu kartını diğer oyunculara göstermek.
- Hesabını tanımak ve oturumunu yönetmek.
- Hesap güvenliği ve kurtarma: e-posta doğrulama kodu, parola sıfırlama kodu, "kullanıcı adımı unuttum" hatırlatması, güvenlik bildirimi (örneğin "e-postan değişti").
- Aynı e-postanın en çok 3 hesapta kullanılmasını sağlamak. Bunun için e-posta dizininde düz adres yerine sunucu anahtarlı HMAC özeti tutulur. Hesap kaydında e-posta, kod gönderebilmek için küçük harfle ve düz olarak tutulur.
- Kötüye kullanımı ve aşırı istekleri sınırlamak.

E-postanı reklam veya pazarlama için kullanmıyoruz.

#### d) Kişisel verilerin kimlere ve hangi amaçla aktarıldığı (md. 10, birinci fıkra, c bendi)

| Alıcı | Amaç | Not |
|---|---|---|
| Cloudflare (Workers, Durable Objects) | Oyun sunucusunu çalıştırmak ve verileri barındırmak | Sunucular yurt dışında olabilir. |
| Cloudflare Email Service (Email Sending, beta) | Doğrulama kodu ve güvenlik e-postalarını göndermek | E-posta adresin bu hizmet üzerinden gönderime girer. |
| GitHub Pages | Oyunun istemci dosyalarını sunmak | Hukukçuya sorulacak: sayfaya erişimde GitHub'ın IP vb. verileri alıp almadığı ve bunun bizim aydınlatmamıza girip girmediği (Soru 8 ve 9). |
| Diğer oyuncular | Oyun adın, seviyen ve rozetin görünür | Herkese açık oyuncu kartı. Arkadaşların ayrıca arkadaşlık durumunu görür. |

Verilerini reklam veya satış amacıyla üçüncü kişilere vermiyoruz. Yetkili kamu kurumlarının yasal talepleri hâlinde aktarım olabilir. Hukukçuya sorulacak: bu cümlenin ve kapsamının doğru ifadesi.

**Yurt dışına aktarım.** Cloudflare altyapısı nedeniyle verilerin yurt dışına aktarılması söz konusu olabilir. Kanun'un 9. maddesinin (2024'te değişik hâli) hangi dayanakla uygulanacağı hukukçuya sorulacak (Soru 1). Oyuncuya "açık rıza" gibi bir dayanak sunulacaksa metin buna göre değişir.

#### e) Toplama yöntemi ve hukuki sebep (md. 10, birinci fıkra, ç bendi)

**Toplama yöntemi:** Verileri, oyunu tarayıcında oynarken ve hesap ekranlarını kullanırken otomatik ve elektronik yolla, senin girdiğin bilgilerden ve cihazından gelen isteklerden alıyoruz.

**Hukuki sebep (öneri, hukukçuya sorulacak):** Kanun'un 5. maddesinin ikinci fıkrasındaki şartlardan şunları öneriyoruz:

- (c) bendi: Bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması kaydıyla, sözleşme taraflarına ait verilerin işlenmesinin gerekli olması. Gerekçe: oyun hesabı ve profil, oyun hizmetinin sunulması için gerekli.
- (f) bendi: İlgili kişinin temel hak ve özgürlüklerine zarar vermemek kaydıyla, veri sorumlusunun meşru menfaati. Gerekçe: güvenlik, kötüye kullanım sınırlama, hesap kurtarma.

Açık rıza (md. 5, birinci fıkra) ana dayanak olarak önerilmiyor. Ancak hukukçuya sorulacak: (c) bendinin oyun hesabı, arkadaş listesi ve herkese açık oyuncu kartı için geçerli sayılıp sayılmayacağı; "Hesabını Koru" için ayrı bir dayanak gerekip gerekmediği; yurt dışı aktarımda ayrıca rıza gerekip gerekmediği; reşit olmayanlar bakımından değişiklik olup olmadığı (Soru 3 ve 4).

#### f) Haklarınız (md. 10, birinci fıkra, d bendi; md. 11)

Kanun'un 11. maddesine göre veri sorumlusuna başvurarak şunları yapabilirsin:

1. Kişisel verilerinin işlenip işlenmediğini öğrenmek.
2. İşlenmişse buna ilişkin bilgi istemek.
3. İşleme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek.
4. Yurt içinde veya yurt dışında verilerin aktarıldığı üçüncü kişileri öğrenmek.
5. Eksik veya yanlış işlenmişse düzeltilmesini istemek.
6. Kanun'un 7. maddesindeki şartlar çerçevesinde silinmesini veya yok edilmesini istemek.
7. Düzeltme ve silme işlemlerinin, verilerin aktarıldığı üçüncü kişilere bildirilmesini istemek.
8. Verilerin yalnızca otomatik sistemlerle analiz edilmesi yüzünden aleyhine bir sonuç çıkmasına itiraz etmek.
9. Kanuna aykırı işleme nedeniyle zarar görürsen zararın giderilmesini istemek.

Hesabını oyun içinden "Hesabı Sil" ile de silebilirsin. Bu işlem e-posta ve dizin kayıtları dahil bütün hesap verini hemen siler. Doğrulanmamış e-posta, 15 dakikalık kod süresi bitince geçersiz olur. Bekleyen kayıt en geç 7 gün içinde silinir. E-postanı değiştirebilirsin.

Hukukçuya sorulacak: "Hesabı Sil" düğmesinin 11. madde kapsamındaki silme talebinin yerine geçip geçmediği. Silme sonrası yasal saklama yükümlülüğü veya yedek/log kalıntısı olup olmadığı (Soru 11 ve 7).

#### g) Başvuru yolu

Başvurunu yazılı olarak veya Kurul'un belirleyeceği diğer yöntemlerle [BAŞVURU E-POSTASI] adresine ya da [ADRES] adresine iletebilirsin (md. 13, birinci fıkra). Talebini, niteliğine göre en kısa sürede ve en geç otuz gün içinde ücretsiz olarak sonuçlandırırız. İşlemin ayrıca maliyeti varsa Kurul'ca belirlenen tarifedeki ücret istenebilir (md. 13, ikinci fıkra). Talebi kabul eder veya gerekçesini açıklayarak reddederiz (md. 13, üçüncü fıkra).

Başvurun reddedilirse, cevabı yetersiz bulursan veya süresinde cevap alamazsan, cevabı öğrendiğin tarihten itibaren otuz ve her hâlde başvuru tarihinden itibaren altmış gün içinde Kişisel Verileri Koruma Kurulu'na şikâyette bulunabilirsin (md. 14, birinci fıkra). Şikâyetten önce veri sorumlusuna başvurmuş olman gerekir (md. 14, ikinci fıkra).

Hukukçuya sorulacak: Başvuruda kimlik doğrulamanın nasıl yapılacağı (hesapta gerçek ad yok; kullanıcı adı gizli). Bkz. Soru 11.

#### h) Metnin güncellenmesi

Metin değişirse yeni sürüm oyunda yayımlanır. Sürüm tarihi: [SÜRÜM TARİHİ].

---

## 3. Hukukçuya soru listesi

Her soruda: bağlam, bizim önerimiz, neden soruyoruz. Önerilerimiz hukuki görüş değildir. Hepsi hukukçuya sorulacak.

### Soru 1 — Yurt dışına aktarım (md. 9, 2024 değişikliği sonrası)

**Bağlam.** Altyapı Cloudflare Workers ve Durable Objects. Sunucular yurt dışında olabilir. E-posta gönderimi Cloudflare Email Service ile. İstemci GitHub Pages'te. Resmî metne göre md. 9 (2/3/2024 tarihli 7499 sayılı Kanunla değişik) üç kademe öngörüyor: yeterlilik kararı (1. ve 2. fıkra); yeterlilik yoksa uygun güvenceler, bunlardan biri standart sözleşme (4. fıkra, c bendi), standart sözleşme imzadan itibaren beş iş günü içinde Kurum'a bildirilir (5. fıkra); bunlar da yoksa yalnız arızi olmak kaydıyla sayılan istisnalar (6. fıkra), örneğin muhtemel riskler hakkında bilgilendirilmiş açık rıza (6. fıkra, a bendi) veya sözleşmenin ifası için zorunluluk (6. fıkra, b bendi). Bildirim yükümlülüğüne uymamanın idari para cezası da var (md. 17).

**Bizim önerimiz.** Cloudflare'in sunduğu veri işleme sözleşmesini (DPA) ve varsa Türkiye için standart sözleşme çözümünü incelemek; standart sözleşme gerekiyorsa imzalayıp süresinde Kurum'a bildirmek. Rıza üzerine kurmamak (arızi olma şartı nedeniyle sürekli aktarımda zayıf kalabilir).

**Neden soruyoruz.**
- Cloudflare gibi bir hizmet sağlayıcıyla yapılan aktarım "yurt dışına aktarım" mı, "veri işleyen" ilişkisi mi, ikisi birden mi?
- Cloudflare'in hangi sözleşmeleri (DPA, SCC benzeri) yeterli? Kurul'un yayımladığı standart sözleşme bizim için şart mı ve kim imzalar?
- Bildirim nasıl ve kime yapılır? Bildirimi kaçırmanın sonucu ne?
- Cloudflare verileri küresel ağda işleyebiliyor. Bölge/yer seçimi yapmak gerekir mi?
- Aydınlatma metninde aktarım için hangi dayanak yazılacak?

### Soru 2 — VERBİS kaydı ve muafiyet eşikleri (md. 16)

**Bağlam.** Resmî metne göre md. 16, ikinci fıkra: kişisel verileri işleyen gerçek ve tüzel kişiler veri işlemeye başlamadan önce Veri Sorumluları Sicili'ne kaydolmak zorundadır; Kurul objektif kriterlere göre kayıt zorunluluğuna istisna getirebilir. İstisna ölçütleri (çalışan sayısı, mali tutar, ana faaliyet konusu gibi) Kurul kararlarında düzenleniyor. Bu ölçütlerin güncel hâlini doğrulayamadık.

**Bizim önerimiz.** Güncel Kurul kararlarındaki muafiyet ölçütlerine bakıp kayıt gerekip gerekmediğine karar vermek. Henüz bilmiyoruz.

**Neden soruyoruz.**
- Küçük bir yapımcı olarak muafiyete girer miyiz? Ölçütlerin güncel hâli nedir? (Eşik rakamları doğrulanmadığı için bu belgeye yazılmadı.)
- Gerçek kişi olarak mı şirket olarak mı kayıt gerekir (Soru 5 ile bağlantılı)?
- Kayıt yoksa "işlemeye başlamadan önce" ifadesi nedeniyle yayın öncesi bir engel var mı?
- Yurt dışında işleme (Cloudflare) muafiyeti etkiler mi?

### Soru 3 — Hukuki sebep: sözleşmenin ifası mı, açık rıza mı

**Bağlam.** Md. 5, birinci fıkra genel kural olarak açık rıza arar. İkinci fıkra istisnaları sayar: (c) sözleşmenin kurulması veya ifasıyla doğrudan ilgili olma ve (f) meşru menfaat dahil.

**Bizim önerimiz.**
- Misafir hesap, profil, oyun adı, arkadaş listesi: sözleşmenin ifası (md. 5/2-c). Oyun kullanım koşulları bir sözleşme sayılırsa.
- Güvenlik, kötüye kullanım sınırlama: meşru menfaat (md. 5/2-f).
- Açık rıza: yalnız gerçekten gerekirse (örneğin ileride reklam).

**Neden soruyoruz.**
- Ücretsiz bir oyunun kullanım koşulları "sözleşme" sayılır mı? Koşulları kabul ettirmemiz (onay kutusu) gerekir mi?
- Herkese açık oyuncu kartı (oyun adı, seviye, rozet) için (c) bendi yeterli mi, yoksa ayrı bir rıza gerekir mi?
- Hesabı korumak için e-posta toplamak "doğrudan ilgili ve gerekli" mi, yoksa isteğe bağlı olduğu için açık rıza mı gerekir?
- Meşru menfaat için denge testi nasıl belgelenir?
- Aynı veri için birden çok sebep yazmak sorun olur mu?

### Soru 4 — Reşit olmayan oyuncular ve veli izni

**Bağlam.** Yaş sorulmuyor. Oyuncular arasında reşit olmayanlar olabilir. Kanun metninde çocuklar için ayrı bir madde bulamadık. Konuyla ilgili Kurul kılavuzları, Medeni Kanun'daki ayırt etme gücü ve ehliyet kuralları ve tüketici mevzuatı olabilir. Bunları doğrulamadık.

**Bizim önerimiz.** Yaş sormamak ve veri toplamayı en aza indirmek (misafir hesapta e-posta yok, gerçek ad yok). Gerekirse kullanım koşullarına "13/15/18 yaş altıysan velinin bilgisi gerekir" benzeri bir cümle eklemek. Eşik hukukçuya sorulacak.

**Neden soruyoruz.**
- Yaş doğrulaması yapmadan hizmet sunmak sorun mu? En azından yaş beyanı almalı mıyız?
- Hangi yaş altında veli izni gerekir? İzin nasıl alınır (e-posta zaten isteğe bağlı)?
- Reşit olmayan bir kişinin sözleşme (md. 5/2-c) dayanağı geçerli olur mu?
- Aydınlatma metni çocukların anlayacağı sadelikte olmalı mı?
- Herkese açık oyuncu kartı ve arkadaş istekleri çocuklar için ek önlem gerektirir mi (örneğin oyun adı kısıtları, sohbet yok)?

### Soru 5 — Veri sorumlusu kim olacak (gerçek kişi ya da şirket)

**Bağlam.** Yapımcı adı kararı henüz verilmedi. Veri sorumlusunun adı, adresi ve başvuru e-postası yer tutucu.

**Bizim önerimiz.** Yayından önce kararı verip tek bir sorumlu belirlemek. Şirket kurulacaksa metni şirket adına yazmak.

**Neden soruyoruz.**
- Gerçek kişi olarak yayımlarsak adres ve kimlik bilgilerimiz herkese açık bir metinde yer alır. Bu kaçınılmaz mı? Posta kutusu veya iş adresi kullanılabilir mi?
- Şirket kurulana kadar geçici bir düzen nasıl olur, devir sırasında veri sorumlusu değişimi nasıl yönetilir, oyunculara bildirim gerekir mi?
- Md. 16 (VERBİS) ve md. 10 açısından gerçek kişi ile tüzel kişi farkı var mı (Soru 2)?
- Veri işleyen ile veri sorumlusu ayrımı: Cloudflare hangisi?

### Soru 6 — İşlemsel e-postalar ve ticari elektronik ileti / İYS

**Bağlam.** E-posta yalnız doğrulama kodu, parola sıfırlama, "kullanıcı adımı unuttum" hatırlatması ve güvenlik bildirimi için gönderilir. Reklam veya pazarlama e-postası yok. Ticari elektronik ileti mevzuatının (ayrı bir kanun ve yönetmelik) ve İleti Yönetim Sistemi'nin (İYS) kapsamını burada doğrulamadık.

**Bizim önerimiz.** Bunların işlemsel/hizmet iletisi olduğunu, ticari ileti sayılmadığını ve İYS kaydı gerekmediğini düşünüyoruz. Pazarlama e-postası hiç göndermeyeceğiz.

**Neden soruyoruz.**
- Bu e-postalar ticari elektronik ileti sayılır mı? İYS kaydı veya onayı gerekir mi?
- E-postaların içine bir gün oyun duyurusu eklenirse durum değişir mi?
- Bu e-postalarda "abonelikten çık" bağlantısı gerekir mi?
- Güvenlik bildirimi ("e-postan değişti") gönderirken eski adrese bildirim yapmak sorun yaratır mı?

### Soru 7 — Saklama süreleri ve imha politikası

**Bağlam.** Bildiğimiz süreler: oturum 180 gün kullanılmazsa düşer; doğrulanmamış e-posta kodu 15 dakika; bekleyen kayıt en geç 7 gün; "Hesabı Sil" hemen siler. Misafir hesabın kendisi için bir "hareketsizlik" silme süresi tanımlı değil (bu sorunun bir parçası, çünkü gereksiz uzun saklama sorun olabilir). Yedekleme veya log kalıntısı varsa sürelerini ayrıca bilmiyoruz.

**Bizim önerimiz.** Kısa bir saklama ve imha tablosu hazırlamak. Hareketsiz hesaplar için bir süre belirlemek (örneğin 2 yıl, hukukçuya sorulacak).

**Neden soruyoruz.**
- Bizim ölçeğimizde yazılı "saklama ve imha politikası" zorunlu mu, yoksa VERBİS muafiyetiyle birlikte kalkar mı? Zorunluluk Kanun'un 7. maddesi ve yönetmelik üzerinden gelir; bunları doğrulamadık, hukukçu söylesin.
- Hareketsiz misafir hesabı için makul süre nedir?
- Silme sonrası yedeklerde kalan veri sorun olur mu?
- Aydınlatma metnine saklama sürelerini yazmak zorunlu mu?

### Soru 8 — Cloudflare loglarındaki IP

**Bağlam.** Kendi kodumuz IP adresini yalnız bellekte geçici sayaçta kullanır, kalıcı yazmaz. Ancak Cloudflare'in kendi altyapı günlükleri ayrıca var ve bizim kontrolümüz sınırlı. GitHub Pages istemci tarafını sunuyor ve onun kendi günlükleri olabilir.

**Bizim önerimiz.** Aydınlatma metninde "kendi kodumuz IP'yi kalıcı yazmaz; altyapı sağlayıcılarının kendi günlükleri olabilir" diye dürüstçe belirtmek (taslakta bu yapıldı).

**Neden soruyoruz.**
- IP adresi kişisel veri mi ve bu günlükler için biz veri sorumlusu muyuz, yoksa Cloudflare/GitHub mu?
- Bu belirsizliği metinde nasıl ifade edeceğiz?
- Cloudflare'de günlük saklama ayarı yapabiliyorsak yapmalı mıyız?
- IP için ayrı bir hukuki sebep gerekir mi (md. 5/2-f)?

### Soru 9 — Çerez ve localStorage aydınlatması

**Bağlam.** Oyun cihaz anahtarını ve oturum anahtarını tarayıcıda saklıyor (localStorage ve olası çerezler). Ayarların da burada tutulduğunu varsayıyoruz. Bunların tam listesi çıkarılacak. Çerez mevzuatının hangi hükme dayandığını doğrulamadık. Reklam veya analiz çerezi yok.

**Bizim önerimiz.** Yalnız zorunlu (oyunun çalışması için gerekli) depolama kullandığımız için çerez onay banner'ı gerekmediğini düşünüyoruz. Aydınlatma metnine kısa bir "tarayıcıda ne saklıyoruz" paragrafı eklemek.

**Neden soruyoruz.**
- localStorage çerez mevzuatı kapsamında mı? Zorunlu depolama için onay gerekir mi?
- Aydınlatma metninde ayrı bir "çerez ve yerel depolama" bölümü şart mı?
- İleride reklam gelince bu değişir (Soru 13).

### Soru 10 — Gizlilik politikası ile aydınlatma metninin ayrılması

**Bağlam.** Elimizde iki şey var: md. 10 kapsamındaki aydınlatma metni ve oyuncuya yönelik genel gizlilik politikası. İkisini tek sayfada mı, ayrı mı sunacağımızı bilmiyoruz. Kısa sürüm oyunda tek ekran olacak.

**Bizim önerimiz.** Ayrı belgeler: (a) kısa sürüm ve tam aydınlatma metni (md. 10), (b) kullanım koşulları, (c) gizlilik politikası ve çerez/depolama bilgisi. Kayıt ekranında aydınlatma metnine bağlantı.

**Neden soruyoruz.**
- Aydınlatmayı "kabul edilen" bir metin yapmamak, yalnız bilgilendirme olarak sunmak doğru mu (aydınlatma onay gerektirmez, rıza ayrı bir işlemdir)?
- Kısa sürüm ve tam metin birlikte yeterli mi? Bilgilendirme ne zaman yapılmalı: kayıt anında mı, ilk açılışta mı? (md. 10 "elde edilmesi sırasında" der.)
- Belgeleri yurt içinde Türkçe sunmak yeterli mi, İngilizce sürüm gerekir mi?

### Soru 11 — Silme talebine yanıt süresi ve başvuru süreci

**Bağlam.** Md. 13'e göre başvurular en kısa sürede ve en geç otuz gün içinde, ücretsiz sonuçlandırılır. Md. 11'e göre silme hakkı md. 7 şartları çerçevesindedir. Oyunda "Hesabı Sil" hemen siler. Ancak oyuncu hesabına girmeden e-posta ile başvurursa kimliğini nasıl doğrularız?

**Bizim önerimiz.** Başvuru e-postası ve oyun içi "Hesabı Sil". E-posta ile başvuruda, hesaba kayıtlı e-postaya kod göndererek doğrulama. Misafir hesabında gerçek kimlik bilgisi olmadığından kimlik doğrulamanın nasıl olacağını hukukçudan soruyoruz.

**Neden soruyoruz.**
- Oyun içi "Hesabı Sil" md. 11 başvurusunun yerine geçer mi? Ek yazılı başvuru istenebilir mi?
- Otuz günlük süre hangi tarihten başlar?
- Başvuru kayıtlarını ne kadar saklamalıyız?
- Başvuruya cevap, gerekçeli ret ve ücret konularında şablon gerekir mi?
- Şikayet yolu (md. 14) metinde nasıl anlatılmalı?

### Soru 12 — Veri ihlali bildirimi

**Bağlam.** Md. 12, beşinci fıkra: işlenen verilerin kanuni olmayan yollarla başkaları tarafından elde edilmesi hâlinde veri sorumlusu bu durumu en kısa sürede ilgilisine ve Kurul'a bildirir. Süreyi (örneğin saat cinsinden) ve usulü Kurul kararından alıyoruz diye duyduk, fakat doğrulamadık; bu yüzden yazmadık.

**Bizim önerimiz.** Kısa bir ihlal müdahale planı hazırlamak: tespit, kapsam, hesap oturumlarını kapatma ve parola sıfırlatma, Kurul'a ve etkilenen kişilere bildirim, kayıt tutma. Etkilenenlere e-posta ile ulaşabildiğimiz hesaplar sınırlı (misafirde e-posta yok); oyun içi duyuru yöntemi.

**Neden soruyoruz.**
- Güncel bildirim süresi ve şekli nedir? Bildirim formu var mı?
- E-postası olmayan misafir hesaplara nasıl "ilgilisine bildirim" yaparız? Oyun içi bildirim yeterli mi?
- Cloudflare kaynaklı bir ihlalde yükümlülük kimde?
- Parola özetinin (PBKDF2+HMAC) sızması hâlinde ne yapılır?
- Teknik ve idari tedbirler (md. 12/1) için asgari bir belge setinden bahsedilebilir mi?

### Soru 13 — İleride reklam ve uygulama içi satın alma gelince ne değişecek

**Bağlam.** Şu an oyunda ödeme yok. İleride reklam ve uygulama içi satın alma düşünülüyor. Bu metnin kapsamı dışında. Burada yalnız bunun hukuki etkisini soruyoruz.

**Bizim önerimiz.** Bu aydınlatma metnini bugünkü gerçeğe göre yayımlamak. Reklam veya satın alma eklenmeden önce metni ve hukuki dayanakları yeniden gözden geçirtmek.

**Neden soruyoruz.**
- Reklam (üçüncü taraf reklam ağları) için hangi dayanak gerekir? Muhtemelen açık rıza ve çerez/izleme onayı; reşit olmayanlar için ek kısıtlar olabilir (Soru 4).
- Reklam ağlarına aktarım yurt dışına aktarım olur (Soru 1) ve yeni alıcı olarak aydınlatmaya eklenir.
- Ödeme sağlayıcı ile veri işleme (fatura, vergi mevzuatı, saklama süreleri) ve tüketici mevzuatı (mesafeli satış, cayma) devreye girer. Hangi kanunlar ve süreler?
- Ticari elektronik ileti ve İYS kapsamı (Soru 6) pazarlama e-postası eklenirse değişir.
- Veri sorumlusu için şirket kurmak gerekir mi (Soru 5)?
- Mevcut oyuncuların verilerini yeni amaçla kullanmak için yeniden bilgilendirme/rıza gerekir mi?

---

## 4. Hukukçu onayına kadar açık kalan yer tutucular ve kararlar

**Yer tutucular (doldurulacak):**

| Yer tutucu | Nerede | Bağlı olduğu karar |
|---|---|---|
| `[VERİ SORUMLUSU ADI]` | Kısa sürüm, tam metin (a) | Yapımcı adı ve gerçek kişi/şirket kararı (Soru 5) |
| `[ADRES]` | Tam metin (a), (g) | Aynı karar |
| `[BAŞVURU E-POSTASI]` | Kısa sürüm, tam metin (a), (g) | Aynı karar; kullanılacak e-posta adresi |
| `[SÜRÜM TARİHİ]` | Tam metin (h) | Yayın tarihi |

**Hukukçuya sorulacak, henüz karara bağlanmamış noktalar:**

1. Yurt dışı aktarım dayanağı ve Cloudflare sözleşmeleri (Soru 1).
2. VERBİS kaydı gerekliliği ve güncel muafiyet ölçütleri (Soru 2).
3. Hukuki sebep seçimi: md. 5/2-c, 5/2-f veya açık rıza (Soru 3).
4. Reşit olmayanlar için yaş sınırı ve veli izni (Soru 4).
5. Veri sorumlusu kimliği (Soru 5).
6. İşlemsel e-postaların ticari ileti/İYS dışında kalması (Soru 6).
7. Saklama süreleri, hareketsiz hesap süresi, imha politikası (Soru 7).
8. IP adresi ve altyapı günlükleri (Soru 8).
9. Çerez ve localStorage bilgilendirmesi (Soru 9).
10. Aydınlatma ile gizlilik politikasının ayrılması, kısa sürümün yeterliliği (Soru 10).
11. Silme/başvuru süreci ve kimlik doğrulama (Soru 11).
12. İhlal bildirimi süresi ve usulü (Soru 12).
13. Reklam ve satın alma geldiğinde değişecekler (Soru 13).
14. Yetkili kamu kurumlarına aktarım cümlesinin doğru ifadesi (Bölüm 2d).
15. GitHub Pages'in rolü ve aydınlatmadaki yeri (Bölüm 2d).

---

## Kaynaklar ve okuma tarihi

Okuma tarihi: 2026-12-07.

Okunan ve doğrulanan kaynak:

- 6698 sayılı Kişisel Verilerin Korunması Kanunu, Mevzuat Bilgi Sistemi güncel birleştirilmiş metin (PDF): https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6698.pdf (Resmî Gazete 07.04.2016, sayı 29677; 7499 sayılı Kanun, 2/3/2024 değişiklikleri işlenmiş).

Bu metinden doğrulanan madde numaraları: md. 5 (işleme şartları; birinci fıkra açık rıza, ikinci fıkra c ve f bentleri), md. 7 (yalnız md. 11'in atıfı üzerinden anıldı; metni ayrıca okunmadı), md. 9 (2024'te değişik: 1, 2, 4 c, 5, 6, 8. fıkralar), md. 10 (aydınlatma, a-d bentleri), md. 11 (haklar), md. 12 (veri güvenliği, 1 ve 5. fıkralar), md. 13 (başvuru, otuz gün), md. 14 (şikâyet, otuz/altmış gün), md. 16 (Veri Sorumluları Sicili), md. 17 (idari para cezaları; yalnız anıldı, ayrıntısı incelenmedi).

Erişilmeye çalışılan ama okunamayan sayfalar:

- https://www.kvkk.gov.tr/Icerik/6649/Kisisel-Verilerin-Korunmasi-Kanunu (yalnız site menüsü döndü, madde metni yok)
- Mevzuat sayfasının HTML hâli (yalnız menü ve üst bilgi döndü)

Doğrulanamayan noktalar (belgeye numara/rakam olarak yazılmadı):

- VERBİS muafiyet eşikleri ve ilgili Kurul kararı numaraları.
- Veri ihlali bildiriminde süre (saat/gün) ve usul; ilgili Kurul kararı.
- Standart sözleşme metinleri, bildirim usulü ve ilgili yönetmelik hükümleri; yurt dışı aktarım yönetmeliği.
- Saklama ve imha yönetmeliği ve md. 7 metni.
- Çocukların verileri hakkında Kurul kılavuzları, Medeni Kanun ehliyet hükümleri.
- Ticari elektronik ileti mevzuatı ve İYS kapsamı.
- Çerez/yerel depolama için dayanak mevzuat.
- Cloudflare ve GitHub'ın güncel veri işleme sözleşmeleri.
