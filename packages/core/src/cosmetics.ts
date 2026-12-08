/**
 * Herkesin gördüğü kimlik kozmetikleri (§37 B5, K11): ıstaka ve avatar çerçevesi.
 * Oyuncu kartıyla (`PlayerCard`) masadaki herkese gider; sunucu yalnız bu listedeki
 * kimlikleri kabul eder, bilinmeyen değer düşer ve istemci varsayılanı (Ceviz / Sade) çizer.
 * Taş yüzü, çuha ve taş arkası kişiseldir, kartla gitmez.
 */

export const RACK_IDS = [
  'rack-ceviz',
  'rack-mese',
  'rack-kiraz',
  'rack-kahvehane',
  'rack-abanoz',
  'rack-cini',
  'rack-sedef',
  'rack-bakir',
  'rack-altin',
  // §72 A: iki usta ıstakası (rozetle açılır) + Gül setinin ıstakası
  'rack-usta-lale',
  'rack-usta-saray',
  'rack-gul',
  // §72 B Küt Pass: Kış Masalı (pass'te kazanılır, satılmaz)
  'rack-kis',
] as const;
export type RackId = (typeof RACK_IDS)[number];
export const DEFAULT_RACK: RackId = 'rack-ceviz';

export const FRAME_IDS = [
  'frame-yok',
  'frame-cini',
  'frame-lale',
  'frame-altin',
  'frame-gumus',
  'frame-zumrut',
  'frame-nar',
  'frame-gul',
  'frame-tac',
  // §72 A: iki usta çerçevesi + Gece setinin çerçevesi
  'frame-usta-lale',
  'frame-usta-saray',
  'frame-gece',
  // §72 B Küt Pass: Kış Masalı
  'frame-kis',
] as const;
export type FrameId = (typeof FRAME_IDS)[number];

/** Rozetle ya da pass'le açılan ıstakalar (Altın Varak, usta ve ay ıstakaları): botlara verilmez. */
export function isEarnedRack(id: string): boolean {
  return id === 'rack-altin' || id.startsWith('rack-usta-') || id === 'rack-kis';
}

/** Botların ıstakası: katalogdan rastgele, koltuğa sabit (rozetle açılanlar hariç). */
export const BOT_RACKS: readonly RackId[] = RACK_IDS.filter((id) => !isEarnedRack(id));

export function cleanRackId(v: unknown): RackId | undefined {
  return typeof v === 'string' && (RACK_IDS as readonly string[]).includes(v) ? (v as RackId) : undefined;
}

export function cleanFrameId(v: unknown): FrameId | undefined {
  return typeof v === 'string' && (FRAME_IDS as readonly string[]).includes(v) ? (v as FrameId) : undefined;
}

/** Koltuğa rastgele bot ıstakası (rnd: 0–1). */
export function botRack(rnd: number): RackId {
  return BOT_RACKS[Math.min(BOT_RACKS.length - 1, Math.floor(rnd * BOT_RACKS.length))];
}
