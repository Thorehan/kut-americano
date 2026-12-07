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
] as const;
export type FrameId = (typeof FRAME_IDS)[number];

/** Botların ıstakası: katalogdan rastgele, koltuğa sabit (rozet ödülü Altın Varak hariç). */
export const BOT_RACKS: readonly RackId[] = RACK_IDS.filter((id) => id !== 'rack-altin');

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
