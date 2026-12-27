import Phaser from 'phaser';
import { profile } from '../profile';

/**
 * Arayüz jetonları (İstişare §26 G5 · docs/GORSEL.md "UI cilası"): süreler, yazı ölçeği, buton boyları,
 * boşluk ve titreşim tek yerden. Yeni kod bu değerleri kullanır; eski ekranlar sırası gelince geçer.
 */

/** Geçiş süreleri (ms). Kutlama anları en çok `celebrate`. */
export const DUR = { fast: 120, base: 180, slow: 250, celebrate: 900 } as const;

/** Kolaylık eğrileri: giriş/çıkış, yaylanma, süzülme. */
export const EASE = { out: 'Quad.easeOut', spring: 'Back.easeOut', inOut: 'Sine.easeInOut' } as const;

/** Yazı ölçeği (px, 1280×720 tasarım alanında). */
export const TYPE = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, h2: 28, h1: 36, hero: 56 } as const;

/** Buton yükseklikleri: küçük · orta · büyük (ana menü dev düğmesi ayrıca). */
export const BTN_H = { s: 44, m: 56, l: 64 } as const;

/** 8'in katları. */
export const space = (n: number) => n * 8;

/** Titreşim süreleri (ms): dokunuş · onay · güçlü an · hata · kutlama. */
export const HAPTIC = { light: 8, medium: 15, strong: 30, error: 40, celebrate: 60 } as const;

/**
 * Istakada basılı tutup per kaldırma (§26 F1, F4): toplam basılı tutma süresi ve yüklenme halkasıyla
 * odağın görünmeye başladığı an (daha kısa dokunuşlarda hiçbir şey görünmez; çift dokunuş titremez).
 */
export const LONG_PRESS = { ms: 450, chargeAfter: 120 } as const;

// ---------------------------------------------------------------- hareketi azalt (§26 G6)

/** Cihazın "hareketi azalt" tercihi (işletim sistemi ayarı). */
export function deviceReducesMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** Azaltılmış hareket açık mı: oyuncunun seçimi, seçmediyse cihaz tercihi. */
export function motionReduced(): boolean {
  return profile().reduceMotion ?? deviceReducesMotion();
}

/** Azaltılmış modda bütün tween'ler bu kadar hızlı oynar (süreler kısalır, akış aynı kalır). */
export const REDUCED_TIME_SCALE = 3;

/** Süre: azaltılmış modda 0 (anında). Arayüz geçişleri bunu kullanır. */
export function dur(ms: number): number {
  return motionReduced() ? 0 : ms;
}

/** Kamera solması: azaltılmış modda neredeyse anında (0 süre olay göndermeyebilir). */
export function fadeDur(ms: number): number {
  return motionReduced() ? 1 : ms;
}

/** Ekran yumuşakça açılır (kararan önceki ekranla aynı renkten); azaltılmış harekette hemen görünür. Hiçbir şeyi bekletmez. */
export function yumusakAc(scene: Phaser.Scene) {
  if (motionReduced()) return;
  const ac = (ms: number) => scene.cameras.main?.fadeIn(ms, 7, 29, 21);
  ac(3000); // ilk iki kare kapalı durur
  // sahne kurulurken geçen uzun ilk kareler geçişin yarısını yutmasın: süre ikinci kareden sonra işler
  scene.events.once('postupdate', () => scene.events.once('postupdate', () => ac(200)));
}

/** Süs amaçlı (döngülü) animasyon başlatılsın mı (süzülme, ışık süpürmesi, arka plan kayması). */
export function decorative(): boolean {
  return !motionReduced();
}

/** Sahnenin tween hızını ayara göre ayarlar (her sahne açılışında ve ayar değişince). */
export function applyMotion(scene: Phaser.Scene) {
  scene.tweens.timeScale = motionReduced() ? REDUCED_TIME_SCALE : 1;
}
