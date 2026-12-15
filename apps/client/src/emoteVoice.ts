/**
 * K22 emote sesi: ön ses (gerçek insan kaydı, dosyadan) + arka ses (fiziksel 'a' adayı; ön ses çalıyorsa ×0,4).
 *
 * Dosyalar `src/assets/emote-ses/<anahtar>.m4a` (emote başına tek mono AAC dosyası; anahtar emoteArt'taki
 * çizim adı: selam, gul, dusun, vay, sinir, cay, bravo, eyvah, ahbe). Klasöre dosya eklemek yeterli; kod değişmez:
 * Vite dosyaları derlemede bulur ve adlarına içerik özeti ekler (önbellek kendiliğinden kırılır).
 * Dosyası olmayan emote için istek gitmez; yalnız arka ses, TAM düzeyde çalar (bkz. emoteBackGain).
 *
 * Yükleme ilk açılış bütçesine (K31) girmez: menü kurulduktan sonra tarayıcı boştayken indirilir.
 * Sessiz kipte hiç indirilmez; ses açılınca indirilir. Gelmeyen dosyada hata gösterilmez.
 */

/** Ön ses çalarken arka katmanın düzeyi (fiziksel emote sesine göre). */
export const EMOTE_BG = 0.4;
/** Arka katmanın düzeyi: ön ses varsa kısılır, yoksa tek ses odur ve tam düzeyde çalar. */
export function emoteBackGain(hasVoice: boolean): number {
  return hasVoice ? EMOTE_BG : 1;
}
/** Ön sesin oyundaki tepe düzeyi (bitiş sesi kadar); dosyanın kendi düzeyinden bağımsız. */
export const VOICE_PEAK = 0.18;
/** Ön ses, arka sesten bu kadar sonra başlar (sn). */
export const VOICE_DELAY = 0.06;
/** Çok kısık kayıt bu kattan fazla yükseltilmez (gürültü büyümesin). */
export const VOICE_MAX_GAIN = 4;

/** `…/emote-ses/gul.m4a` → `gul`. */
export function voiceKeyOf(path: string): string | null {
  const m = /(?:^|\/)([a-z0-9_-]+)\.m4a$/i.exec(path);
  return m ? m[1].toLowerCase() : null;
}

/** Dosyanın tepesi ne olursa olsun oyunda VOICE_PEAK'te çalması için kazanç. */
export function voiceGain(peak: number): number {
  if (!(peak > 0)) return 0;
  return Math.min(VOICE_PEAK / peak, VOICE_MAX_GAIN);
}

/** Bir ses kanalının mutlak tepesi. */
export function peakOf(data: Float32Array): number {
  let p = 0;
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i]);
    if (v > p) p = v;
  }
  return p;
}

const FOUND = import.meta.glob("./assets/emote-ses/*.m4a", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

/** Derlemede bulunan ön ses dosyaları (anahtar → adres). */
export const EMOTE_VOICE_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(FOUND).flatMap(([p, url]) => {
    const k = voiceKeyOf(p);
    return k ? [[k, url]] : [];
  }),
);

type Fetch = (url: string) => Promise<ArrayBuffer | null>;
type Idle = (cb: () => void) => void;

const fetchBytes: Fetch = (url) =>
  fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);

const whenIdle: Idle = (cb) => {
  const w = window as unknown as {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
  };
  if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 4000 });
  else setTimeout(cb, 1500);
};

/**
 * Ön ses dosyalarını indirir (bir kez). Çözme (decodeAudioData) ses bağlamı gerektirir; bağlam ilk dokunuşta
 * kurulur, o yüzden ham baytlar bekletilir ve `take()` ile çözülmeye alınır.
 */
export class VoiceLoader {
  /** idle: başlamadı · waiting: sessiz kipte bekliyor · loading · done */
  state: "idle" | "waiting" | "loading" | "done" = "idle";
  private raw = new Map<string, ArrayBuffer>();
  /** Bayt geldi (çözülmeye hazır). */
  onBytes: (() => void) | null = null;

  constructor(
    private urls: Record<string, string> = EMOTE_VOICE_URLS,
    private get: Fetch = fetchBytes,
    private idle: Idle = whenIdle,
  ) {}

  /** Menü kurulunca (ya da doğrudan masaya girilince) çağrılır; ikinci çağrı bir şey yapmaz. */
  start(muted: boolean) {
    if (this.state !== "idle") return;
    this.state = "waiting";
    if (!muted) this.load();
  }

  /** Ses açıldı: sessiz kipte bekleyen indirme şimdi başlar. */
  unmuted() {
    if (this.state === "waiting") this.load();
  }

  /** Çözülmeyi bekleyen baytları verir (verdiğini unutur). */
  take(): [string, ArrayBuffer][] {
    const all = [...this.raw];
    this.raw.clear();
    return all;
  }

  private load() {
    const keys = Object.keys(this.urls);
    if (!keys.length) {
      this.state = "done";
      return;
    }
    this.state = "loading";
    this.idle(() => {
      let left = keys.length;
      for (const k of keys)
        void this.get(this.urls[k]).then((b) => {
          if (b && b.byteLength) {
            this.raw.set(k, b);
            this.onBytes?.();
          }
          if (--left === 0) this.state = "done";
        });
    });
  }
}
