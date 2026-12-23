import type Phaser from 'phaser';
import { authStatus, loginName, movedAway, sessionDropped, shortAccountId, syncState } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { giftsOn } from '../net/hediye';
import { profile, saveProfile } from '../profile';
import { saglayiciAdlari } from '../koruKural';
import { sfx } from '../sfx';
import { VERSION_LABEL } from '../update';
import { ipucuAcik, ipucuBastan, setIpucuAcik } from '../ustaIpucu';
import { setYakinBak, yakinBakOn } from '../yakinBak';
import { accountPanel } from './accountPanel';
import { Button } from './Button';
import { IconName, icon } from './icons';
import { showNotice } from './notice';
import { linkedProviders, providerName, shownProviders } from './saglayici';
import { RowSpec, settingRow } from './settingRows';
import { header, panel, popIn, popOut, pressable, txt } from './text';
import { DUR, applyMotion, dur, motionReduced } from './tokens';

/**
 * AYARLAR: her açılışta konu kartları; karta dokununca konunun satırları, "Geri" (ve Android geri tuşu) tek
 * adımda kartlara döner. Pencere iki ekranda da aynı boydadır, köşeden kapanır.
 */
export type SettingsTopic = 'ses' | 'oyun' | 'hesap' | 'yardim' | 'hakkinda';
/** Hesap konusunun iç sayfası (giriş sistemi açıkken). */
type Page = SettingsTopic | 'hesabim' | null;

/** Menünün kendi pencereleri ve akışları. */
export interface SettingsHooks {
  giftCode: () => void;
  friendPrivacy: () => void;
  deleteAccount: () => void;
  signIn: () => void;
  /** "İlerlemeni koru" (Google ile isteğe bağlı koruma). */
  protect: () => void;
  droppedInfo: () => void;
  howTo: () => void;
  tutorial: () => void;
  experience: () => void;
  /** Usta'nın ipuçları açıldı ya da baştan başlatıldı. */
  tips: () => void;
  testTools: () => void;
  closed: () => void;
}

export interface SettingsWindow {
  c: Phaser.GameObjects.Container;
  /** Bir üst sayfaya döner; zaten kartlardaysa false. */
  back: () => boolean;
  go: (page: SettingsTopic | null) => void;
  close: () => void;
}

const TOPICS: { key: SettingsTopic; name: string; ic: IconName; sum: string }[] = [
  { key: 'ses', name: 'Ses ve görüntü', ic: 'sound', sum: 'Ses, animasyon' },
  { key: 'oyun', name: 'Oyun', ic: 'dice', sum: 'İfadeler, hediyeler, yakından bakma' },
  { key: 'hesap', name: 'Hesap', ic: 'user', sum: 'Yedek, hediye kodu, hesap silme' },
  { key: 'yardim', name: 'Yardım', ic: 'book', sum: 'Kurallar, öğretici, ipuçları' },
  { key: 'hakkinda', name: 'Hakkında', ic: 'shield', sum: 'Oyunun sürümü' },
];

const W = 1160;
const H = 636;
const X = GAME_W / 2 - W / 2;
const Y = 52; // başlık şeridi pencerenin üstüne taşar
const PAD = 24;
const ROW_H = 92;
const ROW_GAP = 8;

/** Yedeklemenin durduğu hâller: oyuncudan bir şey bekleniyor. */
function cloudTrouble(): 'signedOut' | 'dropped' | null {
  return authStatus() === 'signedOut' ? 'signedOut' : sessionDropped() ? 'dropped' : null;
}

function cloudRow(k: SettingsHooks): RowSpec {
  const title = 'Bulut yedeği';
  const id = shortAccountId();
  const trouble = cloudTrouble();
  const stopped = { kind: 'status', text: 'Durdu', color: UI.goldHex } as const;
  if (movedAway()) return { title, sub: 'Hesabın tarayıcında açık, oradan devam et', right: stopped, run: k.signIn };
  if (trouble === 'signedOut') return { title, sub: 'Oturum kapandı, yeniden giriş yap', right: stopped, run: k.signIn };
  if (trouble === 'dropped') return { title, sub: `Hesabına ulaşılamadı${id ? ` · ${id}` : ''}`, right: stopped, run: k.droppedInfo };
  const sub = id ? `Hesap kimliğin: ${id}` : 'İlerlemen hesabında saklanır';
  const st = syncState();
  if (st === 'synced') return { title, sub, right: { kind: 'status', text: 'Açık ✓', color: UI.greenHex } };
  if (st === 'offline') return { title, sub: 'Bağlantı gelince yeniden denenecek', right: { kind: 'status', text: 'Bağlantı yok', color: UI.muted } };
  return { title, sub, right: { kind: 'status', text: st === 'none' ? 'Hazırlanıyor…' : 'Yedekleniyor…', color: UI.muted } };
}

/** Yalnız koruma açıkken (tam giriş sistemi kapalı) görünür; sağlayıcı yoksa satır hiç yok. */
function protectRow(k: SettingsHooks): RowSpec[] {
  if (authStatus() !== 'off' || sessionDropped()) return [];
  const linked = linkedProviders().map(providerName);
  if (linked.length) return [{ title: 'İlerlemen korunuyor', sub: saglayiciAdlari(linked, 've'), right: { kind: 'status', text: 'Bağlı ✓', color: UI.greenHex }, run: k.protect }];
  const open = shownProviders().map(providerName);
  if (!open.length) return [];
  return [{ title: 'İlerlemeni koru', sub: `${saglayiciAdlari(open, 'ya da')} hesabını bağla, telefonun değişirse hesabına geri dön`, right: { kind: 'status', text: 'Bağlı değil', color: UI.goldHex }, run: k.protect }];
}

export function openSettings(scene: Phaser.Scene, k: SettingsHooks): SettingsWindow {
  const c = scene.add.container(0, 0).setDepth(1000);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const g = scene.add.graphics();
  panel(g, X, Y, W, H, 22, UI.panel, 0.99, UI.stroke, 1);
  const body = scene.add.container(0, 0);
  const close = () => {
    popOut(scene, c);
    k.closed();
  };
  c.add([g, body, new Button(scene, X + W - 10, Y + 10, 56, 56, '', close, UI.red).setIcon(icon('close'), 26).setHitSize(88, 88)]);

  let page: Page = null;
  let mine: ReturnType<typeof accountPanel> = null;

  const rows = (): RowSpec[] => {
    const p = profile();
    if (page === 'ses')
      return [
        {
          title: 'Ses',
          sub: 'Bütün oyun sesleri',
          right: {
            kind: 'toggle',
            on: () => !sfx.muted,
            flip: () => {
              sfx.setMuted(!sfx.muted);
              sfx.unlock();
            },
          },
        },
        {
          // §26 G6: seçilmediyse cihazın "hareketi azalt" tercihi geçerli
          title: 'Animasyon',
          sub: '“Az” seçilirse hareketler azalır',
          right: {
            kind: 'choice',
            labels: ['Tam', 'Az'],
            index: () => (motionReduced() ? 1 : 0),
            pick: (i) => {
              profile().reduceMotion = i === 1;
              saveProfile();
              applyMotion(scene);
            },
          },
        },
      ];
    if (page === 'oyun')
      return [
        {
          title: 'İfadeler',
          sub: 'Kapalıyken masada ifade görünmez, sen de gönderemezsin',
          right: {
            kind: 'toggle',
            on: () => profile().showEmotes !== false,
            flip: () => {
              profile().showEmotes = profile().showEmotes === false;
              saveProfile();
            },
          },
        },
        {
          title: 'Masada hediyeler',
          sub: 'Kapalıyken kimse sana hediye gönderemez',
          right: {
            kind: 'toggle',
            on: giftsOn,
            flip: () => {
              profile().giftsOff = giftsOn() || undefined;
              saveProfile();
            },
          },
        },
        {
          // yeni masada geçerli olur
          title: 'Yakından bakma',
          sub: 'Masada perlere basılı tut ya da iki parmakla yakınlaştır',
          right: { kind: 'toggle', on: yakinBakOn, flip: () => setYakinBak(!yakinBakOn()) },
        },
      ];
    if (page === 'hesap') {
      const st = authStatus();
      const account: RowSpec[] =
        st === 'off' || (st === 'signedOut' && !loginName()) // parolasız hesap: alttaki yedek satırı girişe götürür
          ? []
          : [
              {
                title: 'Hesabım',
                sub: st === 'guest' ? 'Online oynamak için kısa bir kayıt yeter' : st === 'signedOut' ? 'İlerlemen duruyor, yeniden giriş yap' : loginName() ? 'Giriş adı, e-posta, parola, çıkış' : 'Bağlı hesabın, oyun adın, çıkış',
                right: st === 'registered' ? undefined : { kind: 'status', text: st === 'guest' ? 'Tamamlanmadı' : 'Oturum kapandı', color: UI.goldHex },
                run: () => show('hesabim'),
              },
            ];
      return [
        ...account,
        cloudRow(k),
        ...protectRow(k),
        // ileride dağıtılacak kodlar + test oyuncusu kodu
        { title: 'Hediye kodu', sub: 'Sana verilen kodu yaz', run: k.giftCode },
        // §61: anahtarlar Arkadaşlar → Ekle'de; buradan kısayol
        { title: 'Arkadaş gizliliği', sub: 'Arkadaşlar penceresinde açılır', run: k.friendPrivacy },
        // mağaza kuralı: hesap uygulama içinden silinebilmeli
        {
          title: 'Hesabı sil',
          danger: true,
          sub: st === 'registered' && loginName() ? 'Hesabın ve ilerlemen silinir · parolan istenir' : 'Hesabın ve ilerlemen silinir',
          right: { kind: 'button', text: 'Hesabı Sil', run: k.deleteAccount, color: UI.red },
        },
      ];
    }
    if (page === 'yardim') {
      return [
        { title: 'Nasıl Oynanır', sub: 'Oyunun kuralları', run: k.howTo },
        { title: 'Öğretici', sub: 'Oynayarak adım adım öğren', run: k.tutorial },
        // uzun/kısa öğretici buna göre önerilir (§26 A1)
        { title: 'Deneyim', sub: 'Öğretici buna göre önerilir', run: k.experience },
        {
          title: "Usta'nın ipuçları",
          sub: 'Ekranlara ilk girişte yol gösterir',
          right: {
            kind: 'toggle',
            on: ipucuAcik,
            flip: () => {
              setIpucuAcik(!ipucuAcik());
              if (ipucuAcik()) k.tips();
            },
          },
          extra: {
            text: 'Yeniden göster',
            run: () => {
              ipucuBastan();
              paint();
              k.tips();
              showNotice(scene, 'success', 'İpuçları baştan gösterilecek');
            },
          },
        },
      ];
    }
    // test araçları yalnız test oyuncularına görünür, şifre sorar
    return [{ title: 'Sürüm', sub: VERSION_LABEL, right: p.tester ? { kind: 'button', text: 'Test araçları', run: k.testTools, color: 0x8a55ec, icon: 'bolt' } : undefined }];
  };

  const cards = () => {
    const cw = 360;
    const ch = 262;
    const gap = 16;
    const trouble = cloudTrouble();
    TOPICS.forEach((t, i) => {
      const top = i < 3;
      const cx = top ? X + PAD + cw / 2 + i * (cw + gap) : GAME_W / 2 + (i === 3 ? -1 : 1) * (cw / 2 + gap / 2);
      const cy = Y + 48 + ch / 2 + (top ? 0 : ch + gap);
      const b = scene.add.graphics();
      b.fillStyle(0x06191b, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 24);
      b.fillStyle(0x1c5158, 1).fillRoundedRect(cx - cw / 2 + 3, cy - ch / 2 + 3, cw - 6, ch - 10, 22);
      b.fillStyle(0x0a2a2e, 1).fillCircle(cx, cy - 52, 50);
      // yedekleme durduysa uyarı kart ekranında da görünür
      const warn = t.key === 'hesap' && trouble;
      const z = scene.add.zone(cx, cy, cw, ch).setInteractive({ useHandCursor: true });
      body.add([
        b,
        scene.add.image(cx, cy - 52, icon(t.ic)).setDisplaySize(56, 56),
        txt(scene, cx, cy + 34, t.name, 29, '#ffffff', 900).setOrigin(0.5),
        txt(scene, cx, cy + 78, warn ? (movedAway() ? 'Hesabın tarayıcında açık' : trouble === 'signedOut' ? 'Oturum kapandı, giriş yap' : 'Bulut yedeği durdu') : t.sum, 18, warn ? UI.goldHex : UI.muted, 800).setOrigin(0.5),
        z,
      ]);
      pressable(z, () => show(t.key), 24);
    });
  };

  const paint = () => {
    body.removeAll(true);
    mine = null;
    if (page === 'hesabim' && authStatus() === 'off') page = 'hesap';
    const title = page === null ? 'AYARLAR' : page === 'hesabim' ? 'HESABIM' : TOPICS.find((t) => t.key === page)!.name.toLocaleUpperCase('tr');
    body.add(header(scene, GAME_W / 2, Y, title).setScale(1.15));
    if (page === null) return cards();
    body.add(new Button(scene, X + 100, Y + 60, 150, 62, 'Geri', () => back(), UI.slate, 22).setIcon(icon('back'), 24).setHitSize(160, 88));
    const top = Y + 112;
    if (page === 'hesabim') {
      mine = accountPanel(scene, X + PAD, top, W - 2 * PAD);
      if (mine) body.add(mine.c);
      return;
    }
    rows().forEach((r, i) => settingRow(scene, body, X + PAD, top + i * (ROW_H + ROW_GAP), W - 2 * PAD, ROW_H, r));
  };

  const show = (p: Page) => {
    page = p;
    paint();
    body.setAlpha(0);
    scene.tweens.killTweensOf(body);
    scene.tweens.add({ targets: body, alpha: 1, duration: dur(DUR.fast) });
  };
  const back = () => {
    if (page === null) return false;
    show(page === 'hesabim' ? 'hesap' : null);
    return true;
  };

  // yedekleme ve oturum durumu pencere açıkken değişebilir ("Yedekleniyor…" → "Açık")
  const stamp = () => `${syncState()}|${authStatus()}|${sessionDropped()}|${shortAccountId()}|${shownProviders()}|${linkedProviders()}`;
  let last = stamp();
  const watch = scene.time.addEvent({
    delay: 1000,
    loop: true,
    callback: () => {
      if (stamp() === last || scene.input.activePointer.isDown || c.getData('closing')) return;
      last = stamp();
      if (page === 'hesabim' && authStatus() !== 'off') mine?.paint();
      else if (page === null || page === 'hesap' || page === 'hesabim') paint();
    },
  });
  c.once('destroy', () => watch.remove(false));

  paint();
  popIn(scene, c);
  return { c, back, go: show, close };
}
