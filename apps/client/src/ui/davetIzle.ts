import Phaser from 'phaser';
import { GAME_W } from '../layout';
import { type Invite, dismissInvite, liveInvites, onFriends } from '../net/friends';
import { sfx } from '../sfx';
import { DAVET_Y, davetAnahtari, davetYeri, gosterilecekDavet } from '../view/davetKarti';
import { inviteCard } from './friends';
import { netYok } from './internetsiz';
import { istekIzle } from './istekIzle';
import { decorative } from './tokens';

export interface DavetSecenek {
  /** "Katıl": bağlantı var, çağrı listeden düştü; odaya gitmek ekranın işi. */
  katil: (code: string) => void;
  /** Kart ekranın en üstünde mi dursun (verilmezse hep üstte: oda, profil, mağaza). Menüde yalnız pencere açıkken. */
  ustte?: () => boolean;
  /** Doğruyken kart çıkmaz (ör. maça girilirken). */
  gizle?: () => boolean;
  /** Oyuncunun içinde olduğu oda: aynı odaya çağrı gösterilmez. */
  oda?: () => string | undefined;
  /** Menüdekinden başka derinlik (o ekranın pencerelerinin üstünde kalsın). */
  derinlik?: number;
}

/**
 * Oda çağrısı kartını bu ekranda gösterir ve günceller: ekranda bir tane, en son gelen çağrı. Maç sırasında (masa)
 * kurulmaz: çağrı bekler, süresi dolmadıysa oyuncu maçtan çıkınca görünür.
 */
export class DavetIzle {
  kart: Phaser.GameObjects.Container | null = null;

  constructor(
    private scene: Phaser.Scene,
    private o: DavetSecenek,
  ) {
    const off = onFriends(() => this.tazele());
    const ilk = scene.time.delayedCall(900, () => {
      this.tazele();
      scene.time.addEvent({ delay: 100, loop: true, callback: () => this.izle() });
    });
    // arkadaşlık isteği kartı aynı yerde ve aynı ekranlarda; davet kartı dururken bekler
    istekIzle(scene, { derinlik: o.derinlik, bekle: () => !!o.gizle?.() || !!this.kart?.active });
    scene.events.once('shutdown', () => {
      off();
      ilk.remove(false);
      this.kart = null;
    });
  }

  private davet(): Invite | undefined {
    if (this.o.gizle?.()) return undefined;
    return gosterilecekDavet(liveInvites(), this.o.oda?.());
  }

  private izle() {
    if (this.o.gizle || this.o.oda) this.tazele();
    this.yerlestir();
  }

  private yerlestir() {
    if (!this.kart?.active) return;
    const p = davetYeri(this.o.ustte?.() ?? true, GAME_W);
    this.kart.setPosition(p.x, p.y).setScale(p.scale);
  }

  tazele() {
    const inv = this.davet();
    const key = davetAnahtari(inv);
    if (this.kart?.active && this.kart.getData('key') === key) return;
    this.kart?.destroy();
    this.kart = null;
    if (!inv) return;
    const scene = this.scene;
    const kart = inviteCard(
      scene,
      inv,
      DAVET_Y,
      (code) => {
        if (netYok(scene, this.o.derinlik && this.o.derinlik + 1)) return;
        dismissInvite(inv.ref);
        sfx.select();
        this.o.katil(code);
      },
      () => dismissInvite(inv.ref),
    );
    if (this.o.derinlik) kart.setDepth(this.o.derinlik);
    kart.setData('key', key);
    this.kart = kart;
    this.yerlestir();
    if (decorative()) {
      kart.setAlpha(0);
      scene.tweens.add({ targets: kart, alpha: 1, duration: 220 });
    }
    sfx.select();
  }
}
