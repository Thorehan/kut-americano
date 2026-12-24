import { CONTRACTS, FULL_ORDER, RANDOM_MAX_REPEAT, RANDOM_WEIGHTS } from '@kut/core';

/** Nasıl Oynanır penceresinin bir satırı: solda altın başlık, sağda kural yazısı. */
export interface KuralSatiri {
  bas: string;
  govde: string;
}

/** Sekmeler: 0 Temel · 1 Eller · 2 Kural & İşleme · 3 Puan & Modlar. */
export function kuralSayfalari(): KuralSatiri[][] {
  const n = CONTRACTS.length;
  // bölünmez boşluk: "%9" adından kopmaz, satır "·" ile başlamaz
  const oranlar = FULL_ORDER.map((i) => `${CONTRACTS[i].name}\u00a0%${RANDOM_WEIGHTS[i]}`).join('\u00a0· ');
  const s = (bas: string, govde: string): KuralSatiri => ({ bas, govde });
  return [
    [
      s('Taşlar', '4 renk, 1–13, her taştan iki tane + 2 okey.'),
      s('Küt', 'Aynı sayı, farklı renk (kırmızı 7 · sarı 7 · mavi 7).'),
      s('Seri', "Aynı renk, ardışık (mavi 4-5-6). Başa sarma yok: 12-13-1 olmaz. Yere en fazla 5 taşla dizilir (1–8 → 5'li + 3'lü)."),
      s('Dağıtım', 'Herkese 14 taş; başlayana 15. Başlayanın fazlalık taşı herkese gösterilir.'),
      s('Sıran', 'Sıran gelince ortadaki desteden ya da soldakinin attığı taştan çek, oyna, bir taş at. Yandan aldığın taşı aynı sırada geri atamazsın.'),
      s('İstek', 'Sıradaki yan taşı almazsa diğerleri ortadaki üst taşla birlikte isteyebilir; sıradaki sonra ortadan çeker.'),
    ],
    FULL_ORDER.map((c, i) => s(`${i + 1}.  ${CONTRACTS[c].name}`, CONTRACTS[c].description)),
    [
      s('Elin kuralı', "Her elin bir kuralı var (ör. 3'lü küt). Kuralı açmadan per dizemez, işleyemez, bitemezsin."),
      s('Açtığın sıra', 'Kuralı açtığın sırada sadece kural iner; fazlalıklar sonraki sırada.'),
      s('Sonraki sıralar', 'Sonraki sıralarında per dizer, yerdeki perlere taş işlersin; bitebiliyorsan bitersin.'),
      s('Per kaldırma', "Istakada bir taşa basılı tutunca yan yana duran per birlikte kalkar. Çift Eli'nde basılı tutunca yan yana duran çift kalkar."),
      s('Seriye işleme', "Aynı sırada bir serinin aynı ucuna en fazla 2 taş işlenir (3-4-5'e 6-7 olur; 8 sonraki sırada)."),
      s('Okeyi al', 'Yerdeki okeyin yerini tutan taşı koy, okey senin olur, perin sahibine +50. Okeyi başkası işlediyse (yeşil ✓) ceza yazılmaz.'),
      s('Okeyi işleme', 'Okeyi seriye işlerken perin sol yarısına bırakırsan başa, sağ yarısına bırakırsan sona işlenir.'),
      s('İşlek taş', 'Pere işlenebilen ya da okeyin yerini tutan taş. Oyunda işaretlenmez (yalnız öğreticide parlar). Atarsan geri gelir, ortadan 1 taş daha çekersin, +50 ceza, sıra geçer.'),
      s('Bitiş', 'Son taşın kalınca onu ortaya vur ve bit ("Bitir!"); son taş işlek olsa da ceza yok.'),
    ],
    [
      s('Puan', 'Biten −50. Diğerleri elde kalanı yazar: 1–9 kendi sayısı, 10 ve üstü 10, okey 25.'),
      s('Okeyle bitiş', "Okeyle bitiş ×2 (−100), çift okey ×4 (−200). Çift Eli'nde her şey ayrıca ×2."),
      s('Eşli', 'Karşılıklı oturanlar ortaktır; karşı takım iki elin toplamını yazar.'),
      s('Kazanan', `${n} el sonunda en düşük toplam puan kazanır.`),
      s('Kural sırası', `Sıralı mod: kurallar 1→${n}. Rastgele mod: her el oranlarla çekilir, aynı kural art arda gelmez, en fazla ${RANDOM_MAX_REPEAT} kez gelir.`),
      s('Uzunluk', `Tam ${n} el · Kısa 5 el · Özel Eller 4 el (Çift Eli ve Elden Bitme sırayla). Rastgele yalnız Kısa modda.`),
      s('Oranlar', oranlar),
    ],
  ];
}

/** Kaydırma: görünen boy, içerik boyu ve konumdan en büyük kaydırma, sıkıştırılmış konum, çubuk boyu ve yeri. */
export function kaydirma(gorunen: number, icerik: number, konum: number): { enCok: number; konum: number; cubuk: number; cubukY: number } {
  const enCok = Math.max(0, icerik - gorunen);
  const k = Math.min(enCok, Math.max(0, konum));
  const cubuk = enCok ? Math.max(44, (gorunen * gorunen) / icerik) : gorunen;
  return { enCok, konum: k, cubuk, cubukY: enCok ? (k / enCok) * (gorunen - cubuk) : 0 };
}

/** Profil > Kurallar'daki bir kartın sayıları. */
export interface KuralSayisi {
  ad: string;
  oynadi: number;
  acti: number;
  bitirdi: number;
  /** Bitirdiği ellerin oranı; hiç oynanmadıysa "—". */
  oran: string;
}

/** Kural sayıları oyundaki sırayla (14 Çift Eli, 15 Elden Bitme). Kayıt kuralın adıyladır; sıra kaydı etkilemez. */
export function kuralSayilari(per: Readonly<Record<string, { played: number; opened: number; won: number }>>): KuralSayisi[] {
  return FULL_ORDER.map((i) => {
    const ad = CONTRACTS[i].name;
    const { played, opened, won } = per[ad] ?? { played: 0, opened: 0, won: 0 };
    return { ad, oynadi: played, acti: opened, bitirdi: won, oran: played ? `%${Math.round((100 * won) / played)}` : '—' };
  });
}
