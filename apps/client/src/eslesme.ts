import type { PlayerState, SeriView } from '@kut/core';
import { ciftOkeyOn } from '@kut/core';
import { masaSerisi } from './seri';
import { adHarfi } from './view/koltukAdi';

/** Eşleşme kartının ekranda kaldığı süre (ms): ilk dağıtmanın karıştırma bölümü kadar, hamleyi geciktirmez. */
export const ESLESME_MS = 1500;

export interface EslesmeKisi {
  ad: string;
  resim: string;
  renk: number;
  cerceve: string;
  /** Yalnız dördü de biliniyorsa yazılır; yoksa hiçbirinde yok (dört koltuk hep aynı biçimde). */
  seviye: number | null;
  /** Haftalık çift okey rozeti var. */
  cift: boolean;
  ciftMor: boolean;
  /** Süren galibiyet serisi (sunucudan; yoksa 0). */
  seri: number;
  ben: boolean;
}

const RENK = [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a];

/** Kart yalnız Maç Ara oyununun başında çıkar: arkadaş odasında, sürdürülen ve yeniden bağlanılan oyunda çıkmaz. */
export const eslesmeVar = (o: { mac: boolean; yeni: boolean; el: number; biten: number }): boolean => o.mac && o.yeni && o.el === 0 && o.biten === 0;

/** Kartta görünen dört oyuncu, masadaki ad ve resimleriyle. `benSeviye`, `benSeri`: kendi kartım güncel hesaptan. */
export function eslesmeKisileri(oyuncular: readonly PlayerState[], cerceve: (seat: number) => string, benSeviye: number, benSeri: SeriView | null = null): EslesmeKisi[] {
  const sev = oyuncular.map((p) => (p.seat === 0 ? benSeviye : p.isBot ? undefined : p.card?.level));
  const hepsi = sev.every((x) => typeof x === 'number');
  return oyuncular.map((p, i) => ({
    ad: p.name,
    resim: p.avatar ?? adHarfi(p.name),
    renk: p.isBot ? RENK[i % 4] : (p.color ?? RENK[i % 4]),
    cerceve: cerceve(p.seat),
    seviye: hepsi ? sev[i]! : null,
    cift: !!ciftOkeyOn(p.ciftOkey),
    ciftMor: !!ciftOkeyOn(p.ciftOkeyMor),
    seri: masaSerisi(p, benSeri)?.simdi ?? 0,
    ben: p.seat === 0,
  }));
}
