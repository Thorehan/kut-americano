/**
 * Masada hazır ifadeler (§54 K9). Yalnız bu sabit listedeki kimlikler gönderilir; serbest yazı yok
 * (hakaret yazılamaz, denetim gerekmez). Sunucu kimliği doğrular ve koltuk başına hız sınırı uygular.
 */
export interface Emote {
  id: string;
  text: string;
  kind: 'emoji' | 'say';
  /** §72 B: pass'te kazanılan ay tepkisi ya da sözü (yalnız sahibi seçebilir; eski istemci bilinmeyen kimliği göstermez). */
  pass?: boolean;
}

export const EMOTES: readonly Emote[] = [
  { id: 'smile', text: '😄', kind: 'emoji' },
  { id: 'laugh', text: '😂', kind: 'emoji' },
  { id: 'wow', text: '😮', kind: 'emoji' },
  // K22: düşünme (çizimli tepside 'think'; eski sunucu bilinmeyen kimliği yok sayar, eski istemci göstermez)
  { id: 'think', text: '🤔', kind: 'emoji' },
  { id: 'sad', text: '😢', kind: 'emoji' },
  { id: 'huff', text: '😤', kind: 'emoji' },
  { id: 'tea', text: '🍵', kind: 'emoji' },
  // §72 B Küt Pass, Kış Masalı (ücretsiz yol 5 ve 15)
  { id: 'kardan', text: '⛄', kind: 'emoji', pass: true },
  { id: 'kartanesi', text: '❄️', kind: 'emoji', pass: true },
  // ücretli yol 6 ve 18 (Üşüyen, Salep keyfi)
  { id: 'usuyen', text: '🥶', kind: 'emoji', pass: true },
  { id: 'salep', text: '☕', kind: 'emoji', pass: true },
  // Cemre: ücretsiz yol 5 ve 15, ücretli yol 6 ve 18
  { id: 'filiz', text: '🌱', kind: 'emoji', pass: true },
  { id: 'cemre', text: '🔥', kind: 'emoji', pass: true },
  { id: 'cicekveren', text: '🌸', kind: 'emoji', pass: true },
  { id: 'hapsiran', text: '🤧', kind: 'emoji', pass: true },
  { id: 'hi', text: 'Selam!', kind: 'say' },
  { id: 'luck', text: 'Bol şans', kind: 'say' },
  { id: 'congrats', text: 'Tebrikler!', kind: 'say' },
  { id: 'nice', text: 'Güzel hamle', kind: 'say' },
  { id: 'hurry', text: 'Hadi ama!', kind: 'say' },
  { id: 'oops', text: 'Eyvah!', kind: 'say' },
  // K13: 10 yeni söz (eski sunucu bilinmeyen kimliği yok sayar, eski istemci göstermez)
  { id: 'gg', text: 'İyi oyunlar', kind: 'say' },
  { id: 'thanks', text: 'Teşekkürler', kind: 'say' },
  { id: 'hands', text: 'Ellerine sağlık', kind: 'say' },
  { id: 'respect', text: 'Helal olsun', kind: 'say' },
  { id: 'nooo', text: 'Yapma ya!', kind: 'say' },
  { id: 'notiles', text: 'Taş gelmiyor', kind: 'say' },
  { id: 'itsok', text: 'Olur böyle şeyler', kind: 'say' },
  { id: 'yourturn', text: 'Sıra sende', kind: 'say' },
  { id: 'again', text: 'Bir el daha?', kind: 'say' },
  { id: 'bye', text: 'Görüşürüz', kind: 'say' },
  // Kış Masalı'nın sözleri (ücretsiz yol, PASS_THEMES.kis.sozler)
  { id: 'soba', text: 'Sobayı yakın!', kind: 'say', pass: true },
  { id: 'elim', text: 'Elim dondu', kind: 'say', pass: true },
  { id: 'kestane', text: 'Kestaneler hazır', kind: 'say', pass: true },
  { id: 'kartatili', text: 'Kar tatili!', kind: 'say', pass: true },
  // Kış Sarayı'nın sözleri (ücretli yol, PASS_THEMES.kis.paid.sozler)
  { id: 'saraybizim', text: 'Saray bizim!', kind: 'say', pass: true },
  { id: 'saraya', text: 'Saraya buyurun', kind: 'say', pass: true },
  { id: 'buzhamle', text: 'Buz gibi hamle', kind: 'say', pass: true },
  { id: 'cig', text: 'Çığ geliyor!', kind: 'say', pass: true },
  { id: 'kartopu', text: 'Kar topu gibi', kind: 'say', pass: true },
  { id: 'kisuykusu', text: 'Kış uykusu bitti', kind: 'say', pass: true },
  // Cemre'nin sözleri (ücretsiz yol, PASS_THEMES.cemre.sozler)
  { id: 'cemredustu', text: 'Cemre düştü!', kind: 'say', pass: true },
  { id: 'buzlar', text: 'Buzlar çözüldü', kind: 'say', pass: true },
  { id: 'elimisindi', text: 'Elim ısındı', kind: 'say', pass: true },
  { id: 'baharkapida', text: 'Bahar kapıda', kind: 'say', pass: true },
  // Badem Çiçeği'nin sözleri (ücretli yol, PASS_THEMES.cemre.paid.sozler)
  { id: 'cicekgibi', text: 'Çiçek gibi el', kind: 'say', pass: true },
  { id: 'yeserdi', text: 'Taşlar yeşerdi', kind: 'say', pass: true },
  { id: 'nezle', text: 'Bahar nezlesi', kind: 'say', pass: true },
  { id: 'tomurcuk', text: 'Tomurcuk bu daha', kind: 'say', pass: true },
  { id: 'leylekgetirdi', text: 'Leylek getirdi!', kind: 'say', pass: true },
  { id: 'cicekactim', text: 'Çiçek açtım!', kind: 'say', pass: true },
];

/** Hız sınırı: koltuk başına EMOTE_WINDOW_MS içinde en çok EMOTE_LIMIT ifade; fazlası sessizce düşer. */
export const EMOTE_LIMIT = 3;
export const EMOTE_WINDOW_MS = 10_000;
/** Bot başına oyunda en çok bu kadar ifade (seyrek: oyun başında selam, biri eli bitirince tebrik). */
export const BOT_EMOTE_MAX = 2;

const BY_ID = new Map(EMOTES.map((e) => [e.id, e]));

export function isEmoteId(id: unknown): id is string {
  return typeof id === 'string' && BY_ID.has(id);
}

/** Pass'te kazanılan ifadeler; öbürleri herkese açıktır. */
const PASS_IFADE: readonly string[] = EMOTES.filter((e) => e.pass).map((e) => e.id);

/** Hesabın kazandığı Pass ifadeleri (`passItems` içindeki "emote-<id>"); `hepsi`: test oyuncusu. */
export function passIfadeleri(items: readonly string[] | undefined, hepsi = false): string[] {
  return PASS_IFADE.filter((id) => hepsi || items?.includes(`emote-${id}`));
}

/** Bu ifade masada gönderilebilir mi: listede olmalı, Pass ifadesiyse hesabın kazandıklarında (`sahip`) bulunmalı. */
export function ifadeAcik(id: unknown, sahip: readonly string[] | undefined): id is string {
  return isEmoteId(id) && (!PASS_IFADE.includes(id) || !!sahip?.includes(id));
}

export function emoteText(id: string): string {
  return BY_ID.get(id)?.text ?? '';
}

/** Kayan pencereli sayaç (anahtar: koltuk). Sunucu ve istemci (düğmeyi soluk göstermek için) aynı kuralı kullanır. */
export class EmoteLimiter {
  private hits = new Map<number, number[]>();
  constructor(
    private limit = EMOTE_LIMIT,
    private windowMs = EMOTE_WINDOW_MS,
  ) {}

  private recent(key: number, now: number): number[] {
    const h = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    this.hits.set(key, h);
    return h;
  }

  /** İzin varsa sayar ve true döner. */
  allow(key: number, now: number): boolean {
    const h = this.recent(key, now);
    if (h.length >= this.limit) return false;
    h.push(now);
    return true;
  }

  /** Bir sonraki ifadeye kadar bekleme (ms); 0 = şimdi gönderilebilir. Saymaz. */
  waitMs(key: number, now: number): number {
    const h = this.recent(key, now);
    return h.length < this.limit ? 0 : Math.max(0, h[0] + this.windowMs - now);
  }

  clear() {
    this.hits.clear();
  }
}
