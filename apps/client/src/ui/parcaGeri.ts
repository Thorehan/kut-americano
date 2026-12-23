import type Phaser from 'phaser';

/** Açık parça pencereleri (kutu açma, birleştirme, kutu penceresi): Android geri tuşu en üsttekini kapatır. */
const acik = new Map<Phaser.Scene, (() => void)[]>();

/** Pencere açıldı; dönen işlev kaydı siler. */
export function parcaPencere(scene: Phaser.Scene, geri: () => void): () => void {
  const l = acik.get(scene) ?? [];
  acik.set(scene, l);
  l.push(geri);
  const sil = () => {
    const i = l.indexOf(geri);
    if (i >= 0) l.splice(i, 1);
  };
  scene.events.once('shutdown', sil);
  return sil;
}

export const parcaPencereAcik = (scene: Phaser.Scene): boolean => !!acik.get(scene)?.length;

/** Geri tuşu: açık parça penceresi varsa ona gider, true döner. */
export function parcaGeri(scene: Phaser.Scene): boolean {
  const l = acik.get(scene);
  if (!l?.length) return false;
  l[l.length - 1]();
  return true;
}
