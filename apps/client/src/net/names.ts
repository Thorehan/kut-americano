import { accountApi } from '../account';

/**
 * Oyun adı (§61 Faz A), istemci tarafı: canlı denetim ve değiştirme. Ad sunucuda benzersizdir
 * (Türkçe harf, büyük/küçük harf ve boşluk farkı yok sayılır).
 * Eski sunucu (uç nokta yok): `unsupported` döner; ad yalnız cihazda değişir (bugünkü gibi).
 */

export type NameCheck =
  | { kind: 'ok'; mine?: boolean }
  | { kind: 'bad'; reason: string; message: string; suggestions: string[] }
  | { kind: 'offline' }
  | { kind: 'unsupported' };

export async function checkName(name: string, free = false): Promise<NameCheck> {
  const r = await accountApi('GET', `/v1/name/check?name=${encodeURIComponent(name)}${free ? '&free=1' : ''}`);
  if (!r) return { kind: 'offline' };
  if (r.status === 404) return { kind: 'unsupported' };
  if (r.status !== 200) return { kind: 'bad', reason: 'rate', message: String(r.body.error ?? 'Şu an denetlenemedi'), suggestions: [] };
  if (r.body.ok === true) return { kind: 'ok', mine: r.body.mine === true };
  return {
    kind: 'bad',
    reason: String(r.body.reason ?? ''),
    message: String(r.body.message ?? 'Bu ad olmaz'),
    suggestions: Array.isArray(r.body.suggestions) ? (r.body.suggestions as unknown[]).map(String) : [],
  };
}

export type NameSet = { ok: true; name: string } | { ok: false; message: string; suggestions: string[]; status: number };

export async function claimName(name: string, free = false): Promise<NameSet> {
  const r = await accountApi('POST', '/v1/name', { name, ...(free ? { free: true } : {}) });
  if (!r) return { ok: false, status: 0, message: 'Sunucuya ulaşılamadı — ad değiştirmek için bağlantı gerekli.', suggestions: [] };
  if (r.status === 200) return { ok: true, name: String(r.body.name ?? name) };
  return {
    ok: false,
    status: r.status,
    message: String(r.body.error ?? 'Ad değiştirilemedi.'),
    suggestions: Array.isArray(r.body.suggestions) ? (r.body.suggestions as unknown[]).map(String) : [],
  };
}
