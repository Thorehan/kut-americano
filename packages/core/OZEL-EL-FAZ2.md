# §82 Özel eller — Faz 2 planı (ağ, oda, kayıt). KOD YOK.

Faz 1 (bu dal) yalnız çekirdektir: `custom.ts`, `contracts.ts`, `game.ts`, `solver.ts`, `bot.ts`, `split.ts`.
Oda (`room.ts`), protokol (`protocol.ts`), sunucu ve worker Faz 1'de DEĞİŞMEDİ: bugün bir istemci
`rules` içinde 100+ gönderse `cleanContractList` / `cleanOrder` (özel el sayısı 0) bunları atar.

## Yayın sırası (kesin)

1. Önce sunucu (worker + yerel sunucu) yayınlanır. Yeni sunucu eski istemciyle bugünkü gibi çalışır.
2. Sonra istemci (Faz 3 arayüzüyle birlikte). Tersi olursa istemci özel el gönderir, eski sunucu atar,
   oda yalnız hazır ellerle açılır (çökmez; aşağıdaki "yankı" denetimiyle oyuncuya söylenir).

## Protokol (hepsi isteğe bağlı alan; eski taraf yok sayar)

| Yer | Alan | Not |
|---|---|---|
| `ClientMsg create`, `settings` | `custom?: CustomContract[]` | en çok 15 tanım; `cleanCustomContracts` — biri geçersizse ileti reddedilir (`error`), sessizce atılmaz |
| `ClientMsg create`, `join`, `rejoin`, `spectate` | `caps?: string[]` | yeni istemci `['ozelEl']` yollar; eski istemci hiç yollamaz |
| `LobbyInfo` | `custom?: CustomContract[]` | sunucunun kabul ettiği tanımlar (yankı). İstemci yolladığı halde alan gelmezse: "Sunucu özel eli henüz desteklemiyor" |
| `LobbyInfo.rules / order / picked` | 100+i değerleri | yalnız `custom` doluyken |
| oyun görünümü (`viewFor`) | `customContracts` | `...state` ile zaten kopyalanıyor; Faz 1 testinde doğrulandı |
| oda özeti (arkadaş/lobi listesi, `room.ts:325`) | `custom?: true` | "Özel elli oda" rozeti için; tanım taşınmaz |

Boyut: 15 tanım × en çok 7 istek ≈ 1 KB altı; 8 KB ileti sınırında sorun yok.

## Sürüm kapısı: eski istemci özel elli odaya alınmaz

Oda protokolünde bugün sürüm el sıkışması yok. Öneri: yetenek listesi (`caps`).
- Odada `custom` doluyken `join` / `rejoin` / `spectate` iletisinde `caps` içinde `ozelEl` yoksa
  sunucu `{ t: 'error', text: 'Bu oda özel el içeriyor: oyunu güncelle.' }` der ve koltuk vermez.
  (Eski istemci `CONTRACTS[100]` = undefined ile çökerdi; kapı bunu önler.)
- Odadayken kurucu sonradan özel el eklerse: `caps`'i olmayan oturmuş oyuncu varsa `settings` reddedilir
  ("Odadaki bir oyuncunun sürümü eski: özel el eklenemez").
- Maç bulma odalarında (`isMatch`) özel el hiç kabul edilmez.

## Oda (`room.ts`)

- Yeni alan `customs: CustomContract[]` (boş = yok). `settings` içinde önce `custom` temizlenir, sonra
  `rules = cleanContractList(msg.rules, customs.length)`, `order = cleanOrder(msg.order, maxRounds, customs.length)`.
- `custom` küçülürse eski 100+i numaraları geçersiz kalır → `rules` / `order` aynı iletide yeniden temizlenir.
- Kurallar: özel el varsa `ruleOrder` 'classic' (rastgele havuza girmez), `length` 'full'.
- Oyun kurulurken (`room.ts:754`) `customContracts: this.customs` verilir.
- Toplam el sınırı bugünkü gibi (15; test oyuncusu kurucu 30).

## Sayılmama (kullanıcı kararı: "Sayılmasın")

Tek ölçüt: `isCustomGame(game.state)` (oyunda en az bir özel el) ve el bazında `RoundResult.custom`.
- Masa ekonomisi / KP potu (`room.ts:808–823`): özel elli odada giriş ücreti kesilmez, pot ödenmez.
  (Elle kurulan odalarda bugün ücret var mı — Faz 2 başında koddan doğrulanacak.)
- Sıralama, Küt Pass puanı, istatistik, rozet, görev: sunucuya giden oyun sonu bildirimi ve istemcinin
  `progress` yazımı `custom` işaretli oyunda/elde atlanır. İstemci tarafı Faz 3'te (ekran sohbeti);
  sunucu tarafında puan yazan uçlar özel elli oyun bildirimini reddeder (istemciye güvenilmez).
- Karışık oyunda (hazır + özel el) öneri: OYUNUN TAMAMI sayılmaz (kısmi sayım kolay puan kapısı açar).
  → istişareye soru.

## Kayıt

- `RoomSnapshot` (v1 kalır): `customs?: CustomContract[]` isteğe bağlı; yoksa boş. Geri yüklerken
  `cleanCustomContracts`; null dönerse (bozuk kayıt) oda kayıttan açılmaz (bugünkü "bilinmeyen kayıt silinir" yolu).
  `room.ts:1449–1451`'deki `orderList` / `cleanOrder` çağrılarına özel el sayısı verilir.
- Oyun durumu: `GameState.customContracts` kayıtla birlikte gider (Faz 1'de hazır).
- Yerel tek oyunculu kayıt (`kut-save`, istemci): alan isteğe bağlı; `Game.restore` Faz 1 testinde doğrulandı.
  Özel elli kaydın eski istemcide açılmaması için kayıt sürümü yalnız `customContracts` varken yükseltilir (Faz 3).

## Testler (Faz 2'de yazılacak)

- room: özel elli oda kurma, geçersiz tanım reddi, `caps`'siz katılma reddi, sonradan ekleme reddi,
  maç odasında ret, snapshot gidiş-dönüş, eski snapshot (alan yok) aynen açılır.
- server + worker: aynı iletilerle aynı yanıt; pot/sıralama yazılmadığı.
- Eski istemci benzetimi: `caps` yollamayan istemci hazır elli odada bugünkü gibi oynar.

## Kestirim

≈ 1 gün kod + test (çekirdek hazır olduğu için çoğu `room.ts` ve iki sunucu sarmalayıcısı).
