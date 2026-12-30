import type { AccountRecord } from './account';
import { okeyReward } from './ciftOkey';
import { KOPUK_KAPSAM } from './kopukOdul';
import { PASS, type PassGame, passGamePoints, passOf, trDayNum } from './pass';
import type { OkeyMail } from './posta';

/**
 * Oda oyunlarının ve masada başka gerçek oyuncu olmayan online oyunların günlük ödül sınırı: Küt Pass puanı ve okeyle
 * bitirme KP'si. Ayar (ODUL_SINIR,
 * gizli değişken) yokken hiçbir şey sayılmaz ve yazılmaz. Değerler depoya yazılmaz.
 *
 * Ayar JSON'dur, iki değer de zorunludur: {"oda": sayı, "okey": sayı}
 *   oda: başka bir hesapla oynanan oda oyunlarından bir günde en çok Pass puanı
 *   okey: bu iki tür oyunun toplamından bir günde en çok okeyle bitirme KP'si
 * Masada başka hesap yoksa Pass puanı botlarla oyunun günlük sınırına (PASS.botDayCap) girer. Gerçek oyunculu Maç Ara
 * oyununda sınır yok.
 * Gün İstanbul takvimidir.
 */
export interface OdulSinir {
  oda: number;
  okey: number;
}

/** Ayar yoksa ya da bozuksa null. */
export function odulSinirOku(raw: string | undefined | null): OdulSinir | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const { oda, okey, ...fazla } = v as Record<string, unknown>;
  const olur = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 1e6;
  return olur(oda) && olur(okey) && !Object.keys(fazla).length ? { oda, okey } : null;
}

/** mac: Maç Ara'da sayılan masa · oda: masada başka bir hesap da var · bot: başka hesap yok. */
export type OyunTuru = 'mac' | 'oda' | 'bot';

/** Hesaptaki günlük sayaç (yalnız sunucu yazar). `son`: sayılmış son oyunların kimlikleri. */
export interface OdulSayaci {
  d: number;
  oda: number;
  okey: number;
  son: string[];
}

/** Hesabın o gün kalan hakları. */
export interface OdulKalan {
  d: number;
  bot: number;
  oda: number;
  okey: number;
}

const SON = 8;
const sayacOf = (rec: AccountRecord, d: number): OdulSayaci => (rec.odul?.d === d ? rec.odul : { d, oda: 0, okey: 0, son: rec.odul?.son ?? [] });

export function odulKalan(rec: AccountRecord, a: OdulSinir, now: number): OdulKalan {
  const d = trDayNum(now);
  const s = sayacOf(rec, d);
  const p = passOf(rec.pass, now);
  const kalan = (max: number, n: number) => Math.max(0, max - n);
  return { d, bot: kalan(PASS.botDayCap, p.sday === d ? p.sBot : 0), oda: kalan(a.oda, s.oda), okey: kalan(a.okey, s.okey) };
}

/** Kalan haktan verilecek Pass puanı ve okey KP'si; hak başka güne aitse ya da bilinmiyorsa kesilmez. */
export function odulKes(tur: OyunTuru, pass: number, okey: number, k: OdulKalan | null | undefined, now: number): { pass: number; okey: number } {
  if (tur === 'mac' || !k || k.d !== trDayNum(now)) return { pass, okey };
  return { pass: Math.min(pass, k[tur]), okey: Math.min(okey, k.okey) };
}

/** Odanın bildirdiği oyunun sınır bilgisi; yalnız ayar açıkken gelir. */
export interface OdulOyunu {
  /** Oyunun hesaba özel tek kimliği: tekrar gelen bildirim ikinci kez sayılmaz. */
  id: string;
  tur: OyunTuru;
}

/** Biten oyunun ödülünü sınıra göre keser ve sayar (çağıran kaydeder). Oyun önceden sayıldıysa null. */
export function odulSay(rec: AccountRecord, o: OdulOyunu, game: PassGame & { kopuk?: true }, mail: OkeyMail | undefined, a: OdulSinir, now: number): { rec: AccountRecord; pass: number; okey: number } | null {
  if (rec.odul?.son.includes(o.id)) return null;
  const s = sayacOf(rec, trDayNum(now));
  const v = odulKes(o.tur, game.kopuk && KOPUK_KAPSAM.pass ? 0 : passGamePoints(game), mail ? okeyReward(mail.okeys, mail.cifts, mail.eli).kp : 0, odulKalan(rec, a, now), now);
  const mac = o.tur === 'mac';
  return { rec: { ...rec, odul: { d: s.d, oda: s.oda + (o.tur === 'oda' ? v.pass : 0), okey: s.okey + (mac ? 0 : v.okey), son: [...s.son, o.id].slice(-SON) } }, ...v };
}
