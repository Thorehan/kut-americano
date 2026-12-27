import type Phaser from 'phaser';
import { giftsOn } from '../net/hediye';
import { profile, saveProfile } from '../profile';
import { haptic, setTitresim, sfx, titresimAcik } from '../sfx';
import type { IconName } from './icons';
import { HAPTIC, applyMotion, motionReduced } from './tokens';

/** Aç/kapa ayarı: Ayarlar penceresinde ve oyun içi menüde aynı. */
export interface Secenek {
  name: string;
  ic: () => IconName;
  on: () => boolean;
  /** Durum yazıları (açık, kapalı). */
  labels?: [string, string];
  flip: (scene: Phaser.Scene) => void;
}

export const SES: Secenek = {
  name: 'Ses',
  ic: () => (sfx.muted ? 'mute' : 'sound'),
  on: () => !sfx.muted,
  flip: () => {
    sfx.setMuted(!sfx.muted);
    sfx.unlock();
  },
};

/** Sesten ayrı, cihaza özel. Açılınca bir kez titreşir. Yalnız `titresimVar()` iken gösterilir. */
export const TITRESIM: Secenek = {
  name: 'Titreşim',
  ic: () => 'vibrate',
  on: titresimAcik,
  flip: () => {
    setTitresim(!titresimAcik());
    haptic(HAPTIC.strong);
  },
};

/** §26 G6: seçilmediyse cihazın "hareketi azalt" tercihi geçerli. */
export const ANIMASYON: Secenek = {
  name: 'Animasyon',
  ic: () => 'sparkle',
  on: () => !motionReduced(),
  labels: ['Tam', 'Az'],
  flip: (scene) => {
    profile().reduceMotion = !motionReduced();
    saveProfile();
    applyMotion(scene);
  },
};

export const IFADELER: Secenek = {
  name: 'İfadeler',
  ic: () => 'smile',
  on: () => profile().showEmotes !== false,
  flip: () => {
    profile().showEmotes = profile().showEmotes === false;
    saveProfile();
  },
};

export const HEDIYELER: Secenek = {
  name: 'Hediyeler',
  ic: () => 'gift',
  on: giftsOn,
  flip: () => {
    profile().giftsOff = giftsOn() || undefined;
    saveProfile();
  },
};
