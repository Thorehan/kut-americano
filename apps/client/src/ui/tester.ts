import Phaser from 'phaser';
import { CONTRACTS, FinishType, OwnerTestersReply, RoomSummary, TesterRow, normalizeCode } from '@kut/core';
import { checkTesterPass, fetchOwnerTesters, isOwnerAccount, ownerNewTesters, ownerTesterAction, ownerTestersCached, recheckOwner, testerRooms, wipeProgressForTest } from '../account';
import type { LocalController } from '../controller';
import { connection } from '../net/connection';
import { GAME_H, GAME_W, STEP_OPEN_AT, STEP_START, UI } from '../layout';
import { kpAlOnizle, kpAlOnizleniyor } from '../paketler';
import {
  BADGES,
  EXPERIENCE_LABELS,
  KP,
  LEAVE_LOCK_MIN,
  TEA_MONEY,
  TEA_THRESHOLD,
  TESTER_KP,
  THEMES,
  TIERED_BADGES,
  TIER_NAMES,
  TaskProgress,
  VIDEO_DAILY_LIMIT,
  dailyAvailable,
  firstHandLeaveFree,
  grant,
  levelOf,
  onlineLockLeft,
  penaltyExempt,
  profile,
  saveProfile,
  testSelfPenalty,
  themeSlot,
  tierId,
  tierState,
  today,
  videosWatched,
  xpForLevel,
  yesterday,
} from '../profile';
import { refreshTasks, taskDef } from '../progress';
import { clearSave } from '../savegame';
import { forceUpdateCardForTest } from '../update';
import { BOLUMLER, bitenler, ogreticiSifirla } from '../ogretici';
import { fmt, showGain } from './rewards';
import { sfx } from '../sfx';
import { Button } from './Button';
import { promptText } from './htmlPrompt';
import { IconName, icon } from './icons';
import { BadgeIcon, badgeIcon } from './badgeIcons';
import { fitText, header, onTap, panel, popIn, popOut, pressable, txt } from './text';
import { avatar } from './hud';
import { showNotice } from './notice';
import { showOwnerRemove } from './ownerRemove';
import { parcaAcik, parcaView } from '../parca';
import { parcaTestPenceresi } from './parcaTest';
import { PASS_FACES } from './yuzler';

/**
 * Test oyuncusu araçları (Ayarlar'daki gizli düğme; yalnız test oyuncularına görünür, şifreli).
 * Şifre cihazda tutulmaz; bu oturum boyunca bellekte kalır (izleme bağlantısı sunucuda yeniden doğrular).
 */
let sessionPass: string | null = null;

export function testerPass(): string | null {
  return sessionPass;
}

/** Sunucu yanıtı beklenirken ekranın ortasında küçük yazı; dokunuşları engellemez (masada sıra gelmiş olabilir). */
function checkingPill(scene: Phaser.Scene): () => void {
  let c: Phaser.GameObjects.Container | null = null;
  // hızlı yanıtta göz kırpıp geçmesin
  const wait = scene.time.delayedCall(200, () => {
    const t = txt(scene, GAME_W / 2, GAME_H / 2, 'Şifre denetleniyor…', 22, UI.cream, 800).setOrigin(0.5);
    const g = scene.add.graphics();
    panel(g, GAME_W / 2 - t.width / 2 - 34, GAME_H / 2 - 36, t.width + 68, 72, 20, UI.panel, 0.98, PURPLE, 1);
    c = scene.add.container(0, 0, [g, t]).setDepth(9000);
  });
  return () => {
    wait.remove(false);
    c?.destroy();
  };
}

/** Şifre sunucuya soruluyor: düğmeye yeniden basmak ikinci pencereyi açmasın. */
let checking = false;

/**
 * Şifreyi sor (oturumda bir kez). 'ok': açıldı · 'wrong': geçmedi, nedeni (yanlış şifre, çok deneme, bağlantı)
 * burada gösterildi · 'cancel': İptal, boş bırakıp kapatma, yetki yok ya da beklerken ekrandan çıkıldı
 * (§50 T1: iptalde uyarı yok, şifre denetlenmez).
 */
export async function unlockTesterTools(scene: Phaser.Scene): Promise<'ok' | 'wrong' | 'cancel'> {
  if (!profile().tester) return 'cancel';
  if (checking) return 'cancel';
  if (sessionPass) {
    await recheckOwner();
    return 'ok';
  }
  const v = await promptText({ title: 'TEST ARAÇLARI', note: 'Test oyuncusu şifresi', placeholder: 'Şifre', maxLength: 32, okLabel: 'Aç', password: true });
  if (!v || checking || !scene.sys.isActive()) return 'cancel';
  checking = true;
  const hide = checkingPill(scene);
  try {
    const r = await checkTesterPass(v);
    if (r.ok) {
      sessionPass = v;
      await recheckOwner();
    }
    if (!scene.sys.isActive()) return 'cancel';
    if (r.ok) return 'ok';
    sfx.error();
    showNotice(scene, 'warn', r.message);
    return 'wrong';
  } finally {
    checking = false;
    hide();
  }
}

function sheet(scene: Phaser.Scene, title: string, W: number, H: number, depth = 1200, cy = GAME_H / 2) {
  const c = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  c.add(dim);
  const x0 = GAME_W / 2 - W / 2;
  const y0 = cy - H / 2;
  c.add(scene.add.zone(GAME_W / 2, cy, W, H).setInteractive());
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 22, UI.panel, 0.98, 0x8a55ec, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, title, 0x8a55ec));
  const close = () => popOut(scene, c);
  c.add(new Button(scene, x0 + W - 8, y0 + 8, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  onTap(dim, close);
  return { c, x0, y0, W, H, close };
}

/** Masadan açılınca (§50): oyunla ilgili araçlar. */
export interface TableTestHooks {
  /** Botlu oyun (öğretici/önizleme değil); yoksa null. */
  local: Pick<LocalController, 'testNextContract' | 'testFillHand' | 'testDealerMe' | 'testable' | 'game' | 'testFinishRound' | 'testFinishGame' | 'testGiveHand' | 'testFast'> | null;
  /** Eli değiştiren araçtan önce masayı hazırlar; yazı: şu an neden olmaz. */
  hazirla?: () => string | null;
  /** Online masa. */
  online: boolean;
}

export interface TesterOpts {
  depth?: number;
  /** Kendine verilen ceza: menüde kart → şerit akışı; verilmezse kart gösterilir. */
  onPenalty?: (pen: { kp: number; min: number; text: string }) => void;
  /** Menüde: deneyim penceresini aç. */
  openExperience?: () => void;
  /** Menüde: Usta'nın karşılamasını hemen aç (eski hesapta da; kayıt silmez). */
  showWelcome?: () => void;
  /** Masadan açıldıysa. */
  table?: TableTestHooks;
}

type ToolAct = {
  label: string | (() => string);
  run: () => void;
  color?: number | (() => number);
  w: number;
  /** Kullanılamıyorsa nedeni (soluk görünür, basınca nedeni söyler). */
  off?: () => string | null;
};
type ToolRow = { title: string; desc: string; value?: () => string; valueHex?: string; acts: ToolAct[]; danger?: boolean };
type ToolTab = { key: string; label: string; icon: IconName; rows: ToolRow[]; /** İkinci sayfa: satırlar ve ona geçiren düğmenin adı (dönüş düğmesinin adı). */ ikinci?: { rows: ToolRow[]; git: string; don: string }; note?: string; /** Satır yerine özel çizim (K10 sahip sekmesi). */ custom?: boolean };

const PURPLE = 0x8a55ec;
/** Son açılan sekme (pencere kapanıp açılınca hatırlanır). */
let lastTab = 'ceza';
/** İkinci sayfası olan sekmede o sayfa mı açık. */
let ikinciSayfa = false;

const BITIS: { tur: FinishType; ad: string }[] = [{ tur: 'normal', ad: 'Normal' }, { tur: 'okey', ad: 'Okeyle' }, { tur: 'ciftOkey', ad: 'Çift okey' }];
let bitis = 0;

const mmss = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** Onay penceresi (§50 T5): geri dönüşü olmayan araçlar için. */
function confirmTool(scene: Phaser.Scene, depth: number, title: string, body: string, ok: string, onOk: () => void) {
  const c = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setInteractive();
  c.add(dim);
  const W = 580;
  const H = 310;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2;
  c.add(scene.add.zone(GAME_W / 2, GAME_H / 2, W, H).setInteractive());
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 22, UI.panel, 0.98, UI.red, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, title, UI.red));
  c.add(txt(scene, GAME_W / 2, y0 + 58, body, 19, UI.cream, 800, { align: 'center', lineSpacing: 6, wordWrap: { width: W - 60 } }).setOrigin(0.5, 0));
  const close = () => popOut(scene, c);
  onTap(dim, close);
  c.add(
    new Button(scene, GAME_W / 2 - 140, y0 + H - 58, 250, 64, ok, () => {
      close();
      onOk();
    }, UI.red, 20).setHitSize(262, 90),
  );
  c.add(new Button(scene, GAME_W / 2 + 140, y0 + H - 58, 250, 64, 'Vazgeç', close, UI.slate, 20).setHitSize(262, 90));
  popIn(scene, c);
}

/**
 * Test araçları penceresi (§50): sekmeli. Cezalar, Hesap, Görevler, Öğretici, Ekranlar, Oyun.
 * Yalnız bu cihazdaki profili değiştirir (bulut yedeğine her değişiklik gibi gider); ortak odaya,
 * başka oyuncuya dokunan araç yok.
 */
export function showTesterTools(scene: Phaser.Scene, onChange: () => void, opts: TesterOpts = {}) {
  const depth = opts.depth ?? 1200;
  const W = 1180;
  const H = 664;
  const cy = GAME_H / 2 + 14;
  const { c, x0, y0 } = sheet(scene, 'TEST ARAÇLARI', W, H, depth, cy);
  const subtitle = txt(scene, x0 + 30, y0 + 40, '', 15, UI.muted, 800).setOrigin(0, 0.5);
  c.add(subtitle);
  const table = opts.table;
  const local = table?.local && table.local.testable ? table.local : null;
  const done = (text: string) => {
    sfx.select();
    showNotice(scene, 'success', text);
    onChange();
    paint();
  };
  const save = (text: string) => {
    saveProfile();
    done(text);
  };
  const confirm = (title: string, body: string, ok: string, run: () => void) => confirmTool(scene, depth + 200, title, body, ok, run);
  const penalty = (pen: { kp: number; min: number; text: string }) => {
    onChange();
    paint();
    if (opts.onPenalty) opts.onPenalty(pen);
    else showNotice(scene, 'penalty', pen.text, pen.kp ? { amount: `−${pen.kp} ${KP}` } : {});
  };
  const onlyTable = () => (local ? null : table ? 'Yalnız botlu oyunda çalışır' : 'Masada çalışır (masa menüsündeki test düğmesi)');
  /** Masayı değiştiren araç: olursa pencere kapanır (masa görünsün), olmazsa nedeni yazılır. */
  const masada = (is: (l: NonNullable<typeof local>) => string | null, text: string) => {
    if (!local) return;
    const neden = table?.hazirla?.() ?? is(local);
    if (neden) {
      sfx.error();
      showNotice(scene, 'warn', neden);
      return;
    }
    popOut(scene, c);
    sfx.select();
    showNotice(scene, 'success', text);
  };
  const onlyOnline = () => (table?.online ? null : 'Yalnız online masada çalışır');

  const p = () => profile();
  const level = () => levelOf(p().xp);
  const freeThemes = THEMES.filter((t) => t.price === 0 && !t.requires).map((t) => t.id);
  const tasksDone = (list: TaskProgress[]) => list.filter((t) => t.progress >= (taskDef(t.id)?.target ?? 1)).length;

  const tabs: ToolTab[] = [
    {
      key: 'ceza',
      label: 'Cezalar',
      icon: 'stopwatch',
      rows: [
        {
          title: 'Ceza muafiyeti',
          desc: 'Açıkken çıkış cezası almazsın. Kapalıyken normal oyuncu gibi cezalanırsın.',
          acts: [
            {
              label: () => (penaltyExempt() ? 'Açık' : 'Kapalı'),
              color: () => (penaltyExempt() ? UI.green : UI.slate),
              w: 150,
              run: () => {
                p().testerPenalties = penaltyExempt();
                save(penaltyExempt() ? 'Ceza muafiyeti açık' : 'Ceza muafiyeti kapalı: normal oyuncu gibi cezalanırsın');
              },
            },
          ],
        },
        {
          title: 'Kendine çıkış cezası ver',
          desc: 'Gerçek basamaklar: KP kesilir, online kilitlenir.',
          acts: LEAVE_LOCK_MIN.map((m, i) => ({
            label: `${m} dk`,
            w: 118,
            run: () => {
              const pen = testSelfPenalty(i);
              sfx.error();
              penalty({ kp: pen.kp, min: pen.min, text: `Test cezası · ${pen.min} dk online oyun yok` });
            },
          })),
        },
        {
          title: 'Kısa ceza',
          desc: 'Sayacı ve süre bitişini denemek için. KP kesilmez.',
          acts: [
            {
              label: '15 sn',
              w: 150,
              run: () => {
                testSelfPenalty(null, 15);
                sfx.error();
                penalty({ kp: 0, min: 0, text: 'Test cezası · 15 sn online oyun yok' });
              },
            },
          ],
        },
        {
          title: 'Cezayı kaldır',
          desc: 'Kilit ve ceza basamağı sıfırlanır.',
          value: () => (onlineLockLeft() > 0 ? `Kilit ${mmss(onlineLockLeft())}` : 'Kilit yok'),
          acts: [
            {
              label: 'Kaldır',
              color: UI.red,
              w: 150,
              run: () => {
                const l = p().leaves;
                p().leaves = { count: 0, last: 0, lockUntil: 0, firstHandAt: l.firstHandAt };
                save('Ceza kaldırıldı');
              },
            },
          ],
        },
        {
          title: 'İlk el hakkını yenile',
          desc: 'İlk elden cezasız çıkış hakkı geri gelir.',
          value: () => (firstHandLeaveFree() ? 'Hak var' : 'Kullanıldı'),
          acts: [
            {
              label: 'Yenile',
              w: 150,
              run: () => {
                delete p().leaves.firstHandAt;
                save('İlk el hakkı yenilendi');
              },
            },
          ],
        },
      ],
    },
    {
      key: 'hesap',
      label: 'Hesap',
      icon: 'user',
      rows: [
        {
          title: 'Küt Puanı',
          desc: 'Bakiyeyi ayarla.',
          value: () => `${fmt(p().kp)} ${KP}`,
          valueHex: UI.goldHex,
          acts: [
            { label: `+${fmt(TESTER_KP)}`, color: UI.amber, w: 150, run: () => ((p().kp += TESTER_KP), save(`+${fmt(TESTER_KP)} ${KP} eklendi`)) },
            { label: '+1.000', w: 118, run: () => ((p().kp += 1000), save(`+1.000 ${KP}`)) },
            { label: '−1.000', w: 118, run: () => ((p().kp = Math.max(0, p().kp - 1000)), save(`−1.000 ${KP}`)) },
            {
              label: '0',
              color: UI.red,
              w: 86,
              run: () => confirm('KP SIFIRLA', `Bakiyen 0 olur (şimdi ${fmt(p().kp)} ${KP}).\nGeri alınamaz.`, 'Sıfırla', () => ((p().kp = 0), save(`${KP} sıfırlandı`))),
            },
          ],
        },
        {
          title: 'Rozetler',
          desc: 'Tek tek aç ya da hepsini sıfırla.',
          value: () => `${p().badges.length}/${BADGES.length}`,
          acts: [
            { label: 'Rozet Aç ›', color: UI.blue, w: 170, run: () => showBadgeUnlocker(scene, () => (onChange(), paint()), depth + 100) },
            {
              label: 'Sıfırla',
              color: UI.red,
              w: 130,
              run: () =>
                confirm('ROZETLERİ SIFIRLA', 'Bütün rozetler silinir. Sayaçla açılanlar\n(oyun, galibiyet…) menüde yeniden verilir.\nGeri alınamaz.', 'Sıfırla', () => {
                  p().badges = [];
                  p().badgesDue = [];
                  save('Rozetler sıfırlandı');
                }),
            },
          ],
        },
        {
          title: 'Görünümler',
          desc: 'Taş, çuha, arka, çerçeve sahipliği.',
          value: () => `${p().ownedThemes.length}/${THEMES.length + PASS_FACES.length}`,
          acts: [
            {
              label: 'Hepsini aç',
              color: UI.green,
              w: 170,
              run: () => {
                p().ownedThemes = [...THEMES.map((t) => t.id), ...PASS_FACES.map((f) => f.item)];
                save('Bütün görünümler açıldı');
              },
            },
            {
              label: 'Sıfırla',
              color: UI.red,
              w: 130,
              run: () =>
                confirm('GÖRÜNÜMLERİ SIFIRLA', 'Yalnız ücretsizler kalır; takılı olan\nücretsize döner. Geri alınamaz.', 'Sıfırla', () => {
                  const q = p();
                  q.ownedThemes = [...freeThemes];
                  for (const t of THEMES) {
                    const slot = themeSlot(t.kind);
                    if (!q.ownedThemes.includes(q[slot])) q[slot] = freeThemes.find((id) => THEMES.find((x) => x.id === id)?.kind === t.kind) ?? q[slot];
                  }
                  save('Görünümler sıfırlandı');
                }),
            },
          ],
        },
        {
          title: 'Seviye',
          desc: 'XP ile bir sonraki seviyeye geç (seviye ödülü dahil).',
          value: () => `Seviye ${level()}`,
          acts: [
            {
              label: '+1 seviye',
              w: 170,
              run: () => {
                const g = grant(0, xpForLevel(level() + 1) - p().xp);
                showGain(scene, g);
                done(`Seviye ${level()}`);
              },
            },
          ],
        },
        {
          title: 'Yerel kaydı tümden sıfırla',
          desc: 'Profil, ayarlar, yarım oyun ve bulut yedeği sıfırlanır. Test yetkisi hediye koduyla geri gelir.',
          danger: true,
          acts: [
            {
              label: 'Sıfırla…',
              color: UI.red,
              w: 170,
              run: () =>
                confirm('KAYDI SIFIRLA', 'KP, rozetler, görünümler, görevler, ayarlar\nve yarım oyun silinir; bulut yedeği de\nboş profille yazılır.', 'Devam', () =>
                  confirm('SON ONAY', 'Emin misin? Geri alınamaz.\nOyun baştan açılır.', 'Hepsini sil', () => {
                    clearSave();
                    void wipeProgressForTest().then((ok) => {
                      if (!ok) showNotice(scene, 'warn', 'Yedek şimdi yazılamadı; bağlantı gelince yazılır');
                      scene.time.delayedCall(ok ? 300 : 1800, () => location.reload());
                    });
                  }),
                ),
            },
          ],
        },
      ],
      note: 'Ad değiştirme sınırsız ve ücretsiz.',
    },
    {
      key: 'gorev',
      label: 'Görevler',
      icon: 'clipboard',
      rows: [
        {
          title: 'Görevleri sıfırla',
          desc: 'İlerleme ve alınan ödüller silinir.',
          acts: (['daily', 'weekly'] as const).map((k) => ({
            label: k === 'daily' ? 'Günlük' : 'Haftalık',
            w: 130,
            run: () =>
              confirm('GÖREVLERİ SIFIRLA', `${k === 'daily' ? 'Günlük' : 'Haftalık'} görevlerin ilerlemesi ve\nalınan ödülleri silinir. Geri alınamaz.`, 'Sıfırla', () => {
                if (k === 'daily') p().tasks.day = '';
                else p().tasks.week = '';
                refreshTasks();
                save(`${k === 'daily' ? 'Günlük' : 'Haftalık'} görevler sıfırlandı`);
              }),
          })),
        },
        {
          title: 'Görevleri tamamla',
          desc: 'Hepsi "ödülü al" durumuna gelir.',
          value: () => {
            refreshTasks();
            return `${tasksDone(p().tasks.daily)}/${p().tasks.daily.length} · ${tasksDone(p().tasks.weekly)}/${p().tasks.weekly.length}`;
          },
          acts: (['daily', 'weekly'] as const).map((k) => ({
            label: k === 'daily' ? 'Günlük' : 'Haftalık',
            w: 130,
            run: () => {
              refreshTasks();
              for (const t of p().tasks[k]) t.progress = Math.max(t.progress, taskDef(t.id)?.target ?? 1);
              save(`${k === 'daily' ? 'Günlük' : 'Haftalık'} görevler tamamlandı`);
            },
          })),
        },
        {
          title: 'Günlük ödül',
          desc: 'Bugünkü ödül yeniden alınabilir olur.',
          value: () => {
            const d = dailyAvailable();
            return d ? `${d.day}. gün · alınabilir` : `Seri ${p().daily.streak} · alındı`;
          },
          acts: [
            {
              label: 'Yenile',
              w: 130,
              run: () => {
                const d = p().daily;
                if (d.last === today()) p().daily = { last: yesterday(), streak: Math.max(0, d.streak - 1) };
                save('Günlük ödül alınabilir');
              },
            },
            {
              label: 'Seri +1',
              w: 130,
              run: () => {
                const d = p().daily;
                p().daily = { last: d.last || yesterday(), streak: d.streak + 1 };
                save(`Günlük seri ${p().daily.streak}`);
              },
            },
          ],
        },
        {
          title: 'Video ödülleri',
          desc: 'Bugünkü izleme sayacı.',
          value: () => `${videosWatched()}/${VIDEO_DAILY_LIMIT} izlendi`,
          acts: [
            {
              label: 'Sıfırla',
              w: 130,
              run: () => {
                p().videos = { day: '', count: 0 };
                save('Video sayacı sıfırlandı');
              },
            },
          ],
        },
        {
          title: 'Çay parası',
          desc: `KP ${TEA_THRESHOLD}'ün altındaysa günde bir kez +${TEA_MONEY}.`,
          value: () => (p().teaDay === today() ? 'Bugün verildi' : 'Verilebilir'),
          acts: [
            {
              label: 'Yenile',
              w: 130,
              run: () => {
                delete p().teaDay;
                save('Çay parası yeniden verilebilir');
              },
            },
          ],
        },
      ],
    },
    {
      key: 'ogretici',
      label: 'Öğretici',
      icon: 'cap',
      rows: [
        {
          title: 'Öğretici ilerlemesi',
          desc: 'Bölümler baştan başlar.',
          value: () => `${BOLUMLER.filter((b) => bitenler(p()).has(b.id)).length}/${BOLUMLER.length} bölüm`,
          acts: [
            {
              label: 'Sıfırla',
              w: 150,
              run: () => {
                ogreticiSifirla(p());
                save('Öğretici baştan');
              },
            },
          ],
        },
        {
          title: 'İlk açılış',
          desc: 'Göster: Usta şimdi karşılar, kayıt silinmez. Sıfırla: ilk açılış pencereleri yeniden çıkar.',
          acts: [
            {
              label: 'Karşılamayı göster',
              w: 236,
              off: () => (opts.showWelcome ? null : 'Menüde çalışır'),
              run: () => {
                popOut(scene, c);
                opts.showWelcome?.();
              },
            },
            {
              label: 'Sıfırla',
              w: 150,
              run: () => {
                delete p().experience;
                try {
                  localStorage.removeItem('kut-seen-howto');
                  localStorage.removeItem('kut-tutorial-done');
                  localStorage.removeItem('kut-usta');
                } catch {
                  /* depolama yok */
                }
                save('İlk açılış sıfırlandı (menüye dönünce)');
              },
            },
          ],
        },
        {
          title: 'Masa ipuçları',
          desc: 'Bir kez gösterilen ipuçları (kural kartı ipucu) yeniden gösterilir.',
          acts: [
            {
              label: 'Sıfırla',
              w: 150,
              run: () => {
                try {
                  localStorage.removeItem('kut-rule-hint');
                } catch {
                  /* depolama yok */
                }
                done('Masa ipuçları sıfırlandı');
              },
            },
          ],
        },
        {
          title: 'Deneyim',
          desc: 'Önerilen öğretici buna göre değişir.',
          value: () => (p().experience ? EXPERIENCE_LABELS[p().experience!] : 'Seçilmedi'),
          acts: [
            {
              label: 'Değiştir ›',
              w: 150,
              off: () => (opts.openExperience ? null : 'Menüde çalışır'),
              run: () => {
                popOut(scene, c);
                opts.openExperience?.();
              },
            },
          ],
        },
      ],
    },
    {
      key: 'ekran',
      label: 'Ekranlar',
      icon: 'sparkle',
      rows: [
        {
          title: '"Yeni sürüm hazır" kartı',
          desc: 'Gerçek güncelleme olmadan kart gösterilir (menüde).',
          acts: [
            {
              label: 'Göster',
              w: 150,
              run: () => {
                forceUpdateCardForTest();
                popOut(scene, c);
                sfx.select();
              },
            },
          ],
        },
        {
          title: '"KP Al" sekmesi',
          desc: 'Oyunculardan gizli. Açınca yalnız sende, ekrana yeniden girince görünür.',
          acts: [
            {
              label: () => (kpAlOnizleniyor() ? 'Açık' : 'Gizli'),
              color: () => (kpAlOnizleniyor() ? UI.green : UI.slate),
              w: 150,
              run: () => {
                kpAlOnizle(!kpAlOnizleniyor());
                done(kpAlOnizleniyor() ? 'KP Al sekmesi sende açık: Profil › Mağaza' : 'KP Al sekmesi gizli');
              },
            },
          ],
        },
        {
          title: 'Uyarı kartları',
          desc: 'Her türden örnek kart.',
          acts: [
            { label: 'Başarı', color: UI.green, w: 118, run: () => showNotice(scene, 'success', 'Örnek başarı kartı') },
            { label: 'Uyarı', color: UI.amber, w: 118, run: () => showNotice(scene, 'warn', 'Örnek uyarı kartı') },
            { label: 'Ceza', color: UI.red, w: 118, run: () => showNotice(scene, 'penalty', 'Örnek ceza kartı', { amount: `−100 ${KP}` }) },
          ],
        },
        {
          title: 'Ödül gösterimi',
          desc: 'KP, XP, seviye ve rozet kazanma (bakiye değişmez).',
          acts: [
            {
              label: 'Göster',
              w: 150,
              run: () => {
                popOut(scene, c);
                showGain(scene, { kp: 250, xp: 40, levelUp: level() + 1, badges: [BADGES[0]] });
              },
            },
          ],
        },
        {
          title: 'Maçtan çıkış kartı → sayaç',
          desc: '15 sn görünüm; KP kesilmez, kayıt yazılmaz.',
          acts: [
            {
              label: 'Göster',
              w: 150,
              run: () => {
                // yalnız bellekte: profil yazılmadan kilit (yeniden açılınca yok)
                p().leaves = { ...p().leaves, lockUntil: Date.now() + 15_000, selfTest: true };
                penalty({ kp: 0, min: 0, text: 'Maçtan çıkış cezası · örnek görünüm' });
              },
            },
          ],
        },
      ],
    },
    {
      key: 'oyun',
      label: 'Oyun',
      icon: 'dice',
      rows: [
        // yalnız yapımcıda: sunucu izlemeyi test oyuncusuna vermez
        ...(isOwnerAccount()
          ? [
              {
                title: 'Odaları gizlice izle',
                desc: 'Online maçlar ve arkadaş odaları.',
                acts: [{ label: 'İzle ›', color: PURPLE, w: 150, off: () => (table ? 'Menüde çalışır' : null), run: () => void showRoomList(scene, depth + 100) }],
              },
            ]
          : []),
        {
          title: 'Belirli ele atla',
          desc: 'Sonraki el seçtiğin kural olur.',
          value: () => (local ? `Şimdi: ${local.game.contract.name}` : ''),
          acts: [{ label: 'Kural seç ›', w: 170, off: onlyTable, run: () => local && showRulePicker(scene, depth + 100, local, () => paint()) }],
        },
        {
          title: `Elde ${STEP_OPEN_AT}+ taş kur`,
          desc: 'Ortadan çekerek. 31 taşta ıstaka eklentisi (ray) dolu görünür.',
          acts: [STEP_OPEN_AT, STEP_START + 1].map((n) => ({
            label: `${n} taş`,
            w: 118,
            off: onlyTable,
            run: () => {
              const k = local?.testFillHand(n) ?? 0;
              if (k) done(`Eline ${k} taş eklendi (${n})`);
              else showNotice(scene, 'warn', `Elinde zaten ${n}+ taş var ya da el bitti`);
            },
          })),
        },
        {
          title: 'Dağıtan ben olayım',
          desc: 'Sonraki ellerde dağıtan sen olursun (açık kaldıkça).',
          acts: [
            {
              label: () => (local?.testDealerMe ? 'Açık' : 'Kapalı'),
              color: () => (local?.testDealerMe ? UI.green : UI.slate),
              w: 150,
              off: onlyTable,
              run: () => {
                if (!local) return;
                local.testDealerMe = !local.testDealerMe;
                done(local.testDealerMe ? 'Sonraki elden itibaren dağıtan sensin' : 'Dağıtma sırası normale döndü');
              },
            },
          ],
        },
        {
          title: 'Bağlantıyı kes',
          desc: 'Yalnız kendi bağlantın kopar, 5 sn sonra kendiliğinden döner.',
          acts: [
            {
              label: '5 sn',
              w: 118,
              off: onlyOnline,
              run: () => {
                if (connection.dropForTest(5000)) {
                  popOut(scene, c);
                  showNotice(scene, 'warn', 'Test: bağlantı 5 sn kesildi');
                } else showNotice(scene, 'warn', 'Açık bağlantı yok');
              },
            },
          ],
        },
      ],
      ikinci: {
        git: 'Bitiş araçları ›',
        don: '‹ Önceki araçlar',
        rows: [
          {
            title: 'Eli hemen bitir',
            desc: 'Soldaki düğme bitiş türünü değiştirir.',
            acts: [
              { label: () => BITIS[bitis].ad, color: UI.blue, w: 130, off: onlyTable, run: () => ((bitis = (bitis + 1) % BITIS.length), sfx.select(), paint()) },
              { label: 'Ben', w: 90, off: onlyTable, run: () => masada((l) => l.testFinishRound(0, BITIS[bitis].tur), `Eli sen bitiriyorsun · ${BITIS[bitis].ad}`) },
              { label: 'Bot', w: 90, off: onlyTable, run: () => masada((l) => l.testFinishRound(1, BITIS[bitis].tur), `Eli bot bitiriyor · ${BITIS[bitis].ad}`) },
              { label: 'Taş bitti', w: 120, off: onlyTable, run: () => masada((l) => l.testFinishRound(null), 'Ortada taş kalmadı: el berabere bitiyor') },
            ],
          },
          {
            title: 'Oyunu hemen bitir',
            desc: 'Bu el son el olur. Ödüller ve istatistik gerçekten işler.',
            acts: [
              { label: 'Birinci', color: UI.green, w: 130, off: onlyTable, run: () => masada((l) => l.testFinishGame('birinci'), 'Oyun bitiyor: birincisin') },
              { label: 'Sonuncu', w: 130, off: onlyTable, run: () => masada((l) => l.testFinishGame('sonuncu'), 'Oyun bitiyor: sonuncusun') },
            ],
          },
          {
            title: 'Elime taş ver',
            desc: 'Kuralı açan el ya da bitişe tek taş da olur.',
            acts: [
              { label: 'Okey', w: 90, off: onlyTable, run: () => masada((l) => l.testGiveHand('okey'), 'Eline okey geldi') },
              { label: 'Çift okey', w: 120, off: onlyTable, run: () => masada((l) => l.testGiveHand('ciftOkey'), 'Eline iki okey geldi') },
              { label: 'Kural hazır', w: 132, off: onlyTable, run: () => masada((l) => l.testGiveHand('kural'), 'Elin kuralı açmaya hazır') },
              { label: 'Son taş', w: 104, off: onlyTable, run: () => masada((l) => l.testGiveHand('sonTas'), 'Elinde tek taş kaldı: Bitir!') },
            ],
          },
          {
            title: 'Botlar hızlı oynasın',
            desc: 'Yalnız bu masada, açık kaldıkça.',
            acts: [
              {
                label: () => (local?.testFast ? 'Açık' : 'Kapalı'),
                color: () => (local?.testFast ? UI.green : UI.slate),
                w: 150,
                off: onlyTable,
                run: () => {
                  if (!local) return;
                  local.testFast = !local.testFast;
                  done(local.testFast ? 'Botlar hızlı oynuyor' : 'Botlar normal hızda');
                },
              },
            ],
          },
        ],
      },
      note: table ? (table.online ? 'Botlu oyun araçları online masada çalışmaz.' : '') : 'Soluk araçlar masada çalışır (masa menüsünde test düğmesi).',
    },
  ];

  // K15: parça kutuları açıksa tek satır, araçlar kendi penceresinde (bu sekmede beşinci satıra yer var)
  if (parcaAcik())
    tabs.find((t) => t.key === 'ogretici')!.rows.push({
      title: 'Parça kutusu',
      desc: 'Kutu ver, parçaları tamamla, süreleri aç, sıfırla.',
      value: () => `${parcaView()?.kutular.length ?? 0} kutu`,
      acts: [{ label: 'Aç ›', color: UI.blue, w: 150, run: () => parcaTestPenceresi(scene, depth + 100, () => (onChange(), paint())) }],
    });

  // K10: yalnız sahibe (sunucu doğruladıysa) test oyuncusu listesi sekmesi; bugünkü sekmeler yerinde
  const own = ownerTestersCached();
  let ownView: OwnerTestersReply | null = null;
  let ownState: 'idle' | 'loading' | 'denied' | 'offline' = 'idle';
  let ownPage = 0;
  // §64 kuru sayım: sahip sekmesinin içinde ikinci görünüm (sekme sayısı artmasın)
  let ownMode: 'testers' | 'audit' | 'removed' = 'testers';
  let auditPage = 0;
  let removedPage = 0;
  // §65: kaldır / geri ver isteği sürerken ikinci dokunuş yok sayılır
  let ownBusy = false;
  if (own) tabs.push({ key: 'sahip', label: `Test Oyuncuları · ${own.testers.length}`, icon: 'team', rows: [], custom: true, note: 'Yalnız ad, kısa kimlik, tarih ve oyun sayısı' });
  if (!tabs.some((t) => t.key === lastTab)) lastTab = 'ceza';

  // sekmeler (sol): 232×78 görünür, dokunma alanı 232×92 (812×375'te ≈48 CSS px).
  // Sahip sekmesiyle 7 sekme: 232×74, adım 84 (≈44 CSS px) — pencereye sığsın
  const tabW = 232;
  const tabStep = tabs.length > 6 ? 84 : 92;
  const tabH = tabs.length > 6 ? 74 : 78;
  const tabTop = y0 + 72;
  const tabBtns = tabs.map((t, i) => {
    const b = new Button(scene, x0 + 24 + tabW / 2, tabTop + tabStep * i + tabH / 2, tabW, tabH, t.label, () => pick(t.key), UI.slate, t.custom ? 17 : 21).setIcon(icon(t.icon), t.custom ? 26 : 30).setHitSize(tabW, tabStep);
    c.add(b);
    return b;
  });
  // sahip sekmesinde yeni sayısı rozeti (bakınca söner)
  const ownIdx = tabs.findIndex((t) => t.key === 'sahip');
  let ownBadge: Phaser.GameObjects.Container | null = null;
  if (ownIdx >= 0) {
    ownBadge = scene.add.container(x0 + 24 + tabW - 6, tabTop + tabStep * ownIdx + 6);
    const n = ownerNewTesters(own).length;
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 1).fillCircle(0, 0, 19);
    bg.fillStyle(UI.red, 1).fillCircle(0, 0, 16);
    ownBadge.add([bg, txt(scene, 0, 1, `+${n}`, 14, '#fff', 900).setOrigin(0.5)]);
    ownBadge.setVisible(n > 0);
    c.add(ownBadge);
  }
  const cx0 = x0 + 24 + tabW + 20;
  const cw = x0 + W - 24 - cx0;
  const rowH = 104;
  const body = scene.add.container(0, 0);
  c.add(body);
  const foot = txt(scene, cx0 + cw / 2, y0 + H - 26, '', 15, UI.muted, 800).setOrigin(0.5);
  c.add(foot);
  let painters: (() => void)[] = [];

  const pick = (key: string) => {
    if (lastTab !== key) sfx.select();
    lastTab = key;
    render();
  };

  /** Sahip sekmesi (K10): açılınca sunucudan güncel liste (bakış kaydedilir), sayfa başına 5 satır. */
  const renderOwner = () => {
    const top = tabTop;
    const bottom = y0 + H - 52;
    if (!ownView) {
      const msg =
        ownState === 'denied' ? 'Yetki yok: sunucu bu hesabı sahip olarak tanımadı.' : ownState === 'offline' ? 'Sunucuya ulaşılamadı.' : 'Liste yükleniyor…';
      body.add(txt(scene, cx0 + cw / 2, (top + bottom) / 2 - 20, msg, 20, ownState === 'denied' ? UI.redHex : UI.muted, 800).setOrigin(0.5));
      if (ownState === 'offline') body.add(new Button(scene, cx0 + cw / 2, (top + bottom) / 2 + 44, 190, 64, 'Yenile', () => loadOwner(), UI.slate, 19).setHitSize(200, 90));
      if (ownState === 'idle') loadOwner();
      return;
    }
    const v = ownView;
    const per = 5;
    // görünüm seçici: test oyuncuları | ad sayımı (eski sunucuda sayım alanı yok: "—")
    const auditN = v.nameAudit ? String(v.nameAudit.length) : '—';
    const seg = (x: number, label: string, mode: typeof ownMode) => {
      const b = new Button(scene, x, top + 16, 208, 46, label, () => {
        if (ownMode === mode) return;
        sfx.select();
        ownMode = mode;
        render();
      }, UI.slate, 17).setHitSize(212, 64);
      b.setSelected(ownMode === mode, UI.slate);
      body.add(b);
    };
    // §65: kaldırma yalnız yeni sunucuda (satırda `ref`, yanıtta `removed`); eski sunucuda düğme yok
    const canRemove = !!v.removed;
    if (!canRemove && ownMode === 'removed') ownMode = 'testers';
    seg(cx0 + 104, `Oyuncular · ${v.testers.length}`, 'testers');
    seg(cx0 + 320, `Ad sayımı · ${auditN}`, 'audit');
    if (canRemove) seg(cx0 + 536, `Kaldırılanlar · ${v.removed!.length}`, 'removed');
    if (ownMode === 'audit') return renderAudit(v, top, per);
    if (ownMode === 'removed') return renderRemoved(v, top, per);
    const pages = Math.max(1, Math.ceil(v.testers.length / per));
    ownPage = Math.min(ownPage, pages - 1);
    const week = v.testers.filter((t) => !t.legacy && v.now - t.joinedAt < 7 * DAY).length;
    foot.setText(`Toplam ${v.testers.length}${week ? ` · bu hafta +${week}` : ''} · adlar her açılışta sunucudan güncel${canRemove ? ' · Kaldır onay ister, hesap silinmez' : ''}`);
    if (pages > 1) {
      const pg = txt(scene, cx0 + cw - 96, top + 16, `${ownPage + 1}/${pages}`, 17, UI.cream, 900).setOrigin(0.5);
      const prev = new Button(scene, cx0 + cw - 160, top + 16, 64, 44, '‹', () => ((ownPage = Math.max(0, ownPage - 1)), render()), UI.slate, 32).setHitSize(72, 64);
      const next = new Button(scene, cx0 + cw - 32, top + 16, 64, 44, '›', () => ((ownPage = Math.min(pages - 1, ownPage + 1)), render()), UI.slate, 32).setHitSize(72, 64);
      prev.setAlpha(ownPage > 0 ? 1 : 0.42);
      next.setAlpha(ownPage < pages - 1 ? 1 : 0.42);
      body.add([pg, prev, next]);
    }
    // sütunlar (merkez x): kimlik, katıldı, son görülme, oyun
    // §65: sağ uçta "Kaldır" düğmesine yer (sütunlar sola kayar)
    const col = canRemove ? { id: cx0 + 390, joined: cx0 + 500, seen: cx0 + 618, games: cx0 + 722 } : { id: cx0 + 440, joined: cx0 + 566, seen: cx0 + 698, games: cx0 + 822 };
    const headY = top + 50;
    body.add(txt(scene, cx0 + 84, headY, 'OYUNCU', 14, UI.muted, 900).setOrigin(0, 0.5));
    for (const [x, t] of [[col.id, 'KİMLİK'], [col.joined, 'KATILDI'], [col.seen, 'SON GÖRÜLME'], [col.games, 'OYUN']] as const)
      body.add(txt(scene, x, headY, t, 14, UI.muted, 900).setOrigin(0.5));
    if (!v.testers.length) {
      body.add(
        txt(scene, cx0 + cw / 2, top + 200, 'Henüz test oyuncusu yok.\nTest kodunu giren ya da uygulamayı açan test oyuncusu burada görünür.', 18, UI.muted, 800, { align: 'center', lineSpacing: 6 }).setOrigin(0.5),
      );
      return;
    }
    const g = scene.add.graphics();
    body.add(g);
    const rowH = 80;
    v.testers.slice(ownPage * per, ownPage * per + per).forEach((t, i) => {
      const y = top + 66 + i * (rowH + 8);
      const fresh = t.joinedAt > v.newSince;
      g.fillStyle(fresh ? 0x10302a : 0x06191b, fresh ? 0.9 : 0.55);
      g.fillRoundedRect(cx0, y, cw, rowH, 14);
      if (fresh) {
        g.lineStyle(2, UI.gold, 0.85);
        g.strokeRoundedRect(cx0, y, cw, rowH, 14);
      }
      const cy2 = y + rowH / 2;
      body.add(avatar(scene, g, cx0 + 44, cy2, 24, t.color ?? 0x3a6a8a, t.avatar ?? (t.name.slice(0, 1).toLocaleUpperCase('tr') || '?')));
      const name = txt(scene, cx0 + 84, t.prevName ? cy2 - 11 : cy2, t.name || '(adsız)', 22, '#ffffff', 900).setOrigin(0, 0.5);
      fitText(name, t.name || '(adsız)', 210, 22, 15);
      body.add(name);
      if (t.prevName) body.add(txt(scene, cx0 + 84, cy2 + 16, `eski adı: ${t.prevName}`, 15, UI.muted, 800).setOrigin(0, 0.5));
      if (fresh) body.add(pill(scene, Math.min(cx0 + 84 + name.displayWidth + 40, cx0 + 344), cy2 + (t.prevName ? -11 : 0), 'YENİ'));
      body.add(txt(scene, col.id, cy2, t.short, 19, '#ffffff', 900).setOrigin(0.5));
      body.add(txt(scene, col.joined, t.legacy ? cy2 - 9 : cy2, dayMonth(t.joinedAt), 19, '#ffffff', 900).setOrigin(0.5));
      if (t.legacy) body.add(txt(scene, col.joined, cy2 + 15, 'ilk görülme', 14, UI.muted, 800).setOrigin(0.5));
      const ago = v.now - t.seenAt;
      body.add(txt(scene, col.seen, cy2, seenText(ago), 19, ago < 10 * 60_000 ? UI.greenHex : '#ffffff', 900).setOrigin(0.5));
      body.add(txt(scene, col.games, cy2, fmt(t.games), 19, '#ffffff', 900).setOrigin(0.5));
      // §65: satırda doğrudan "Kaldır" + onay (sönük kırmızı; 812'de dokunma alanı ≈ 44 CSS px)
      if (canRemove && t.ref) body.add(new Button(scene, cx0 + cw - 70, cy2, 112, 52, 'Kaldır', () => askRemove(t), 0x6b3a35, 18).setHitSize(120, 84));
    });
  };

  /** §65 onay: hesap silinmez; test rozeti, araçlar ve listedeki yeri gider. */
  const askRemove = (t: TesterRow) => {
    const name = t.name || '(adsız)';
    confirm(
      'TEST YETKİSİNİ KALDIR',
      `${name} · ${t.short}\nTest rozeti ve araçları kalkar, listeden düşer.\nHesabı, adı ve KP'si silinmez. Test kodunu yeniden giremez; "Kaldırılanlar"dan geri verebilirsin.`,
      'Kaldır',
      () => void ownerAct('remove', t.ref!, name),
    );
  };

  const ownerAct = async (action: 'remove' | 'restore', ref: string, name: string) => {
    if (ownBusy) return;
    ownBusy = true;
    const r = await ownerTesterAction(action, ref);
    ownBusy = false;
    if (!c.active) return;
    if (!r.ok) {
      sfx.error();
      showNotice(scene, 'warn', r.message);
      return;
    }
    sfx.select();
    const who = r.name || name;
    showNotice(scene, 'success', action === 'remove' ? `${who}: test yetkisi kaldırıldı` : `${who}: test yetkisi geri verildi`);
    loadOwner();
  };

  /** §65 "Kaldırılanlar": hesap silinmedi; "Geri ver" yetkiyi ve listedeki yeri geri açar. */
  const renderRemoved = (v: OwnerTestersReply, top: number, per: number) => {
    const rows = v.removed ?? [];
    foot.setText("Kaldırılan hesap silinmez · test kodunu yeniden giremez · 'Geri ver' yetkiyi geri açar");
    const pages = Math.max(1, Math.ceil(rows.length / per));
    removedPage = Math.min(removedPage, pages - 1);
    if (pages > 1) {
      const pg = txt(scene, cx0 + cw - 96, top + 16, `${removedPage + 1}/${pages}`, 17, UI.cream, 900).setOrigin(0.5);
      const prev = new Button(scene, cx0 + cw - 160, top + 16, 64, 44, '‹', () => ((removedPage = Math.max(0, removedPage - 1)), render()), UI.slate, 32).setHitSize(72, 64);
      const next = new Button(scene, cx0 + cw - 32, top + 16, 64, 44, '›', () => ((removedPage = Math.min(pages - 1, removedPage + 1)), render()), UI.slate, 32).setHitSize(72, 64);
      prev.setAlpha(removedPage > 0 ? 1 : 0.42);
      next.setAlpha(removedPage < pages - 1 ? 1 : 0.42);
      body.add([pg, prev, next]);
    }
    const col = { id: cx0 + 440, at: cx0 + 600 };
    const headY = top + 50;
    body.add(txt(scene, cx0 + 24, headY, 'OYUNCU', 14, UI.muted, 900).setOrigin(0, 0.5));
    for (const [x, t] of [[col.id, 'KİMLİK'], [col.at, 'KALDIRILDI']] as const) body.add(txt(scene, x, headY, t, 14, UI.muted, 900).setOrigin(0.5));
    if (!rows.length) {
      body.add(txt(scene, cx0 + cw / 2, top + 200, 'Kaldırılan test oyuncusu yok.', 18, UI.muted, 800).setOrigin(0.5));
      return;
    }
    const g = scene.add.graphics();
    body.add(g);
    const rowH = 80;
    rows.slice(removedPage * per, removedPage * per + per).forEach((r, i) => {
      const y = top + 66 + i * (rowH + 8);
      g.fillStyle(0x06191b, 0.4);
      g.fillRoundedRect(cx0, y, cw, rowH, 14);
      const cy2 = y + rowH / 2;
      const name = txt(scene, cx0 + 24, cy2, r.name || '(adsız)', 22, UI.muted, 900).setOrigin(0, 0.5);
      fitText(name, r.name || '(adsız)', 300, 22, 15);
      body.add(name);
      body.add(txt(scene, col.id, cy2, r.short, 19, '#ffffff', 900).setOrigin(0.5));
      body.add(txt(scene, col.at, cy2, dayMonth(r.at), 19, '#ffffff', 900).setOrigin(0.5));
      body.add(new Button(scene, cx0 + cw - 86, cy2, 136, 52, 'Geri ver', () => void ownerAct('restore', r.ref, r.name || '(adsız)'), UI.green, 18).setHitSize(144, 84));
    });
  };

  /**
   * §64 kuru sayım: bugünkü süzgece takılan ESKİ kayıtlı adlar. Yalnız sayım: ad değişmez, oyuncuya
   * hiçbir şey görünmez. Oyuncular uygulamayı açtıkça eklenir.
   */
  const renderAudit = (v: OwnerTestersReply, top: number, per: number) => {
    const rows = v.nameAudit;
    foot.setText('Yalnız sayım: ad değişmez, oyuncuya bir şey görünmez · oyuncu uygulamayı açınca eklenir');
    if (!rows) {
      body.add(txt(scene, cx0 + cw / 2, top + 200, 'Sunucu bu sayımı henüz yapmıyor (eski sürüm).', 18, UI.muted, 800).setOrigin(0.5));
      return;
    }
    const pages = Math.max(1, Math.ceil(rows.length / per));
    auditPage = Math.min(auditPage, pages - 1);
    if (pages > 1) {
      const pg = txt(scene, cx0 + cw - 96, top + 16, `${auditPage + 1}/${pages}`, 17, UI.cream, 900).setOrigin(0.5);
      const prev = new Button(scene, cx0 + cw - 160, top + 16, 64, 44, '‹', () => ((auditPage = Math.max(0, auditPage - 1)), render()), UI.slate, 32).setHitSize(72, 64);
      const next = new Button(scene, cx0 + cw - 32, top + 16, 64, 44, '›', () => ((auditPage = Math.min(pages - 1, auditPage + 1)), render()), UI.slate, 32).setHitSize(72, 64);
      prev.setAlpha(auditPage > 0 ? 1 : 0.42);
      next.setAlpha(auditPage < pages - 1 ? 1 : 0.42);
      body.add([pg, prev, next]);
    }
    const col = { id: cx0 + 440, why: cx0 + 620, at: cx0 + 810 };
    const headY = top + 50;
    body.add(txt(scene, cx0 + 24, headY, 'KAYITLI AD', 14, UI.muted, 900).setOrigin(0, 0.5));
    for (const [x, t] of [[col.id, 'KİMLİK'], [col.why, 'NEDEN'], [col.at, 'İLK GÖRÜLME']] as const) body.add(txt(scene, x, headY, t, 14, UI.muted, 900).setOrigin(0.5));
    if (!rows.length) {
      body.add(
        txt(scene, cx0 + cw / 2, top + 200, 'Süzgece takılan kayıtlı ad yok.\nOyuncular uygulamayı açtıkça sayılır.', 18, UI.muted, 800, { align: 'center', lineSpacing: 6 }).setOrigin(0.5),
      );
      return;
    }
    const g = scene.add.graphics();
    body.add(g);
    const rowH = 80;
    rows.slice(auditPage * per, auditPage * per + per).forEach((r, i) => {
      const y = top + 66 + i * (rowH + 8);
      g.fillStyle(0x06191b, 0.55);
      g.fillRoundedRect(cx0, y, cw, rowH, 14);
      const cy2 = y + rowH / 2;
      const name = txt(scene, cx0 + 24, cy2, r.name, 22, '#ffffff', 900).setOrigin(0, 0.5);
      fitText(name, r.name, 300, 22, 15);
      body.add(name);
      body.add(txt(scene, col.id, cy2, r.short, 19, '#ffffff', 900).setOrigin(0.5));
      const bad = r.reason === 'bad';
      body.add(txt(scene, col.why, cy2, bad ? 'Uygunsuz' : 'Ayrılmış / taklit', 18, bad ? UI.redHex : UI.goldHex, 900).setOrigin(0.5));
      body.add(txt(scene, col.at, cy2, dayMonth(r.at), 19, '#ffffff', 900).setOrigin(0.5));
    });
  };

  const loadOwner = () => {
    ownState = 'loading';
    if (lastTab === 'sahip') render();
    void fetchOwnerTesters(true).then((r) => {
      if (!c.active) return;
      if (r === 'denied') ownState = 'denied';
      else if (r === null) ownState = 'offline';
      else {
        ownView = r;
        ownState = 'idle';
        ownBadge?.setVisible(false);
        tabBtns[ownIdx]?.setLabel(`Test Oyuncuları · ${r.testers.length}`);
      }
      if (lastTab === 'sahip') render();
    });
  };
  function paint() {
    painters.forEach((f) => f());
  }

  const render = () => {
    const tab = tabs.find((t) => t.key === lastTab) ?? tabs[0];
    tabBtns.forEach((b, i) => b.setSelected(tabs[i] === tab, UI.slate));
    body.removeAll(true);
    painters = [];
    subtitle
      .setText(tab.custom ? 'Bu sekme yalnız oyunun sahibine görünür (sunucu doğrular)' : 'Yalnız test oyuncularına görünür · yalnız bu hesabı etkiler')
      .setColor(tab.custom ? '#c9a8ff' : UI.muted);
    if (tab.custom) {
      // alt yazı görünüme göre renderOwner'da (yüklenirken sekmenin notu)
      foot.setText(tab.note ?? '');
      // N40: cihazından düşmüş hesabı adıyla silme (yalnız yapımcı); alt başlık satırının sağında, sekme içeriğine binmez
      body.add(
        new Button(scene, x0 + W - 170, y0 + 36, 200, 40, 'Eski hesabı sil ›', () => showOwnerRemove(scene, depth + 100, () => ((ownView = null), (ownState = 'idle'), render())), UI.red, 16).setHitSize(220, 60),
      );
      renderOwner();
      return;
    }
    const g = scene.add.graphics();
    body.add(g);
    const iki = tab.ikinci;
    (iki && ikinciSayfa ? iki.rows : tab.rows).forEach((r, i) => {
      const y = tabTop + i * rowH;
      const h = rowH - 10;
      g.fillStyle(r.danger ? 0x3a1512 : 0x06191b, r.danger ? 0.75 : 0.55);
      g.fillRoundedRect(cx0, y, cw, h, 16);
      if (r.danger) {
        g.lineStyle(2, UI.red, 0.9);
        g.strokeRoundedRect(cx0, y, cw, h, 16);
      }
      // düğmeler sağdan sola; dokunma alanı satır boyu (94 ≈ 49 CSS px)
      let ax = cx0 + cw - 16;
      const btns: { b: Button; a: ToolAct }[] = [];
      for (const a of [...r.acts].reverse()) {
        const label = typeof a.label === 'function' ? a.label() : a.label;
        const col = typeof a.color === 'function' ? a.color() : (a.color ?? UI.slate);
        const b = new Button(scene, ax - a.w / 2, y + h / 2, a.w, 64, label, () => {
          const why = a.off?.();
          if (why) {
            sfx.error();
            showNotice(scene, 'warn', why);
            return;
          }
          a.run();
        }, col, 19).setHitSize(a.w + 10, h);
        body.add(b);
        btns.push({ b, a });
        ax -= a.w + 12;
      }
      const free = ax - cx0 - 30;
      const off = r.acts.every((a) => !!a.off?.());
      const title = txt(scene, cx0 + 22, y + 24, r.title, 22, r.danger ? UI.redHex : '#ffffff', 900).setOrigin(0, 0.5);
      const desc = txt(scene, cx0 + 22, y + 42, r.desc, 17, UI.muted, 700, { lineSpacing: 1, wordWrap: { width: free } }).setOrigin(0, 0);
      body.add([title, desc]);
      const value = r.value ? txt(scene, ax - 4, y + 24, '', 18, r.valueHex ?? UI.cream, 900).setOrigin(1, 0.5) : null;
      if (value) body.add(value);
      const rowPaint = () => {
        title.setAlpha(off ? 0.5 : 1);
        desc.setAlpha(off ? 0.5 : 1);
        if (value) value.setText(r.value!());
        for (const { b, a } of btns) {
          if (typeof a.label === 'function') b.setLabel(a.label());
          if (typeof a.color === 'function') b.setColor(a.color());
          b.setAlpha(a.off?.() ? 0.42 : 1);
        }
      };
      painters.push(rowPaint);
      rowPaint();
    });
    if (iki) {
      // sağ altta sayfa düğmesi var: not onun solunda, satırlarla aynı kapta
      foot.setText('');
      body.add(txt(scene, cx0 + (cw - 250) / 2, y0 + H - 40, tab.note || 'Her araç sonucu kartla bildirir', 15, UI.muted, 800).setOrigin(0.5));
      const git = () => {
        ikinciSayfa = !ikinciSayfa;
        sfx.select();
        render();
      };
      body.add(new Button(scene, cx0 + cw - 120, y0 + H - 40, 240, 52, ikinciSayfa ? iki.don : iki.git, git, UI.blue, 20).setHitSize(250, 78));
    } else foot.setText([tab.note, 'Sıfırlamalar onay ister · her araç sonucu kartla bildirir'].filter(Boolean).join('   ·   '));
  };
  render();
  // kalan kilit süresi gibi değerler saniyede bir tazelenir
  const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: () => c.active && paint() });
  c.once('destroy', () => tick.remove(false));
  popIn(scene, c);
}

/** Sonraki elin kuralını seç (botlu oyun, §50). */
function showRulePicker(scene: Phaser.Scene, depth: number, local: NonNullable<TableTestHooks['local']>, after: () => void) {
  const W = 1080;
  const H = 600;
  const { c, x0, y0, close } = sheet(scene, 'SONRAKİ EL', W, H, depth);
  const s = local.game.state;
  const last = s.roundIndex >= s.lastRound;
  c.add(
    txt(scene, GAME_W / 2, y0 + 44, last ? 'Bu son el: sonraki el yok.' : `Şimdi El ${s.roundIndex - s.firstRound + 1}: ${local.game.contract.name}`, 17, last ? UI.redHex : UI.muted, 800).setOrigin(0.5),
  );
  const cols = 3;
  const bw = (W - 80 - (cols - 1) * 14) / cols;
  CONTRACTS.forEach((k, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = x0 + 40 + bw / 2 + col * (bw + 14);
    const y = y0 + 110 + row * 92;
    const b = new Button(scene, x, y, bw, 72, `${i + 1}. ${k.name}`, () => {
      if (!local.testNextContract(i)) {
        sfx.error();
        showNotice(scene, 'warn', 'Bu son el: sonraki el yok');
        return;
      }
      close();
      sfx.select();
      showNotice(scene, 'success', `Sonraki el: ${k.name}`);
      after();
    }, UI.slate, 17).setHitSize(bw + 10, 92);
    if (last) b.setAlpha(0.42);
    c.add(b);
  });
  popIn(scene, c);
}

/** İstenen rozeti aç: tek rozetler açılır, seviyeli rozetler bir sonraki seviyeye çıkar. */
function showBadgeUnlocker(scene: Phaser.Scene, onChange: () => void, depth = 1300) {
  const singles = BADGES.filter((b) => !b.tier);
  const rows = singles.length + TIERED_BADGES.length;
  const perCol = Math.ceil(rows / 2);
  const rowH = 44;
  const H = Math.min(680, 110 + perCol * rowH);
  const W = 1000;
  const { c, x0, y0 } = sheet(scene, 'ROZET AÇ', W, H, depth);
  const g = scene.add.graphics();
  c.add(g);
  const items: { icon: BadgeIcon; name: string; state: () => string; can: () => boolean; open: () => void }[] = [
    ...singles.map((b) => ({
      icon: b.icon,
      name: b.name,
      state: () => (profile().badges.includes(b.id) ? 'Açık ✓' : 'Kilitli'),
      can: () => !profile().badges.includes(b.id),
      open: () => profile().badges.push(b.id),
    })),
    ...TIERED_BADGES.map((d) => ({
      icon: d.icon,
      name: d.name,
      state: () => {
        const t = tierState(d).tier;
        return t ? `${TIER_NAMES[t - 1]} (${t}/${d.counts.length})` : `Kilitli (0/${d.counts.length})`;
      },
      can: () => tierState(d).tier < d.counts.length,
      open: () => profile().badges.push(tierId(d, tierState(d).tier + 1)),
    })),
  ];
  const colW = (W - 60) / 2;
  items.forEach((it, i) => {
    const col = Math.floor(i / perCol);
    const x = x0 + 30 + col * colW;
    const y = y0 + 62 + (i % perCol) * rowH;
    g.fillStyle(0x06191b, 0.55);
    g.fillRoundedRect(x, y, colW - 12, rowH - 6, 12);
    c.add(badgeIcon(scene, x + 22, y + (rowH - 6) / 2, it.icon, 26));
    c.add(txt(scene, x + 44, y + (rowH - 6) / 2, it.name, 16, '#fff', 900).setOrigin(0, 0.5));
    const st = txt(scene, x + colW - 120, y + (rowH - 6) / 2, '', 13, UI.muted, 800).setOrigin(1, 0.5);
    c.add(st);
    const btn = new Button(scene, x + colW - 66, y + (rowH - 6) / 2, 92, 32, 'Aç', () => {
      if (!it.can()) return;
      it.open();
      saveProfile();
      sfx.select();
      paint();
      onChange();
    }, UI.green, 15);
    c.add(btn);
    const paint = () => {
      st.setText(it.state());
      btn.setEnabled(it.can());
    };
    paint();
  });
  popIn(scene, c);
}

/** İzleme listesinin sekmesi (pencere kapanıp açılınca hatırlanır). */
let roomTab: 'match' | 'friend' | null = null;
const ROOM_LIST_REFRESH_MS = 5000;
const ROOM_ROWS = 6;

/**
 * Odaları gizlice izle (§28 A): Online maçlar / Arkadaş odaları sekmeleri, bekleyen odalar da
 * listelenir; satıra dokununca izlenir. Liste boş olsa bile oda koduyla doğrudan izlenebilir.
 * Pencere açıkken liste 5 sn'de bir yenilenir.
 */
async function showRoomList(scene: Phaser.Scene, depth = 1300) {
  const pass = sessionPass;
  if (!pass) return;
  const W = 960;
  const H = 620;
  const { c, x0, y0, close } = sheet(scene, 'ODALARI İZLE', W, H, depth);
  const cx = GAME_W / 2;
  const watch = (code: string) => {
    close();
    sfx.select();
    scene.scene.start('spectate', { code });
  };
  let rooms: RoomSummary[] = [];
  let error = '';
  let loaded = false;
  // sekmeler ve "Kodla İzle"
  const tabMatch = new Button(scene, x0 + 160, y0 + 66, 250, 50, '', () => pick('match'), UI.slate, 16);
  const tabFriend = new Button(scene, x0 + 420, y0 + 66, 250, 50, '', () => pick('friend'), UI.slate, 16);
  c.add([tabMatch, tabFriend]);
  c.add(
    new Button(scene, x0 + W - 140, y0 + 66, 220, 50, 'Kodla İzle', async () => {
      const v = await promptText({ title: 'ODA KODU', note: 'Listede olmasa da izlenir.', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'İzle' });
      const code = v ? normalizeCode(v) : '';
      if (code.length === 4 && c.active) watch(code);
    }, 0x8a55ec, 16).setIcon(icon('edit'), 22),
  );
  const body = scene.add.container(0, 0);
  c.add(body);
  const foot = txt(scene, x0 + 40, y0 + H - 46, '', 14, UI.muted, 800).setOrigin(0, 0.5);
  c.add(foot);
  const pick = (t: 'match' | 'friend') => {
    roomTab = t;
    sfx.select();
    paint();
  };
  const paint = () => {
    if (!body.active) return;
    const match = rooms.filter((r) => r.match);
    const friend = rooms.filter((r) => !r.match);
    const tab = roomTab ?? (match.length || !friend.length ? 'match' : 'friend');
    tabMatch.setLabel(`Online maçlar (${match.length})`).setSelected(tab === 'match', UI.slate);
    tabFriend.setLabel(`Arkadaş odaları (${friend.length})`).setSelected(tab === 'friend', UI.slate);
    body.removeAll(true);
    const list = tab === 'match' ? match : friend;
    const msg = !loaded ? 'Yükleniyor…' : error || (list.length ? '' : tab === 'match' ? 'Şu an online maç yok.' : 'Şu an açık arkadaş odası yok.');
    if (msg) body.add(txt(scene, cx, y0 + 150, msg, 18, error ? UI.redHex : UI.muted, 800).setOrigin(0.5));
    const g = scene.add.graphics();
    body.add(g);
    list.slice(0, ROOM_ROWS).forEach((rm, i) => {
      const y = y0 + 106 + i * 70;
      const waiting = rm.status === 'waiting';
      g.fillStyle(0x06191b, 0.6);
      g.fillRoundedRect(x0 + 30, y, W - 60, 62, 14);
      body.add(txt(scene, x0 + 50, y + 31, rm.code, 24, '#fff', 900).setOrigin(0, 0.5));
      // durum rozeti
      const bw = 104;
      g.fillStyle(waiting ? UI.gold : UI.green, 1);
      g.fillRoundedRect(x0 + 140, y + 17, bw, 28, 14);
      body.add(txt(scene, x0 + 140 + bw / 2, y + 31, waiting ? 'Bekliyor' : 'Oynanıyor', 14, waiting ? '#3a2600' : '#fff', 900).setOrigin(0.5));
      const dt = txt(scene, x0 + 260, y + 9, roomDetail(rm), 16, '#fff', 900);
      body.add(dt);
      if (rm.custom) {
        // §82: "özel elli oda" rozeti, ayrıntının hemen sağında
        const ct = txt(scene, dt.x + dt.width + 24, y + 19, 'Özel elli', 14, '#0b2740', 900).setOrigin(0, 0.5);
        g.fillStyle(0x9fd0ff, 1);
        g.fillRoundedRect(ct.x - 10, y + 8, ct.width + 20, 22, 11);
        body.add(ct);
      }
      body.add(txt(scene, x0 + 260, y + 35, roomPlayers(rm), 14, UI.muted, 800));
      const z = scene.add.zone(x0 + W / 2, y + 31, W - 60, 62).setInteractive({ useHandCursor: true });
      body.add(z);
      pressable(z, () => watch(rm.code));
      body.add(txt(scene, x0 + W - 54, y + 31, 'İzle ›', 17, UI.goldHex, 900).setOrigin(1, 0.5));
    });
    const more = list.length - ROOM_ROWS;
    foot.setText(`${more > 0 ? `+${more} oda daha (kodla izlenebilir) · ` : ''}Liste ${ROOM_LIST_REFRESH_MS / 1000} sn'de bir yenilenir`);
  };
  let busy = false;
  const load = async () => {
    if (busy) return;
    busy = true;
    const r = await testerRooms(pass);
    busy = false;
    if (!c.active) return;
    loaded = true;
    error = r.ok ? '' : r.message;
    if (r.ok) rooms = r.rooms;
    paint();
  };
  c.add(new Button(scene, x0 + W - 140, y0 + H - 50, 200, 52, 'Yenile', () => void load(), UI.slate, 17));
  const tick = scene.time.addEvent({ delay: ROOM_LIST_REFRESH_MS, loop: true, callback: () => void load() });
  c.once('destroy', () => tick.remove(false));
  paint();
  popIn(scene, c);
  await load();
}

/** Satırın üst yazısı: oynanan odada el/kural, bekleyen odada mod ve seçilen eller. */
function roomDetail(rm: RoomSummary): string {
  const kind = rm.match ? `Maç${rm.table ? ` · ${rm.table}` : ''}` : rm.mode === 'team' ? 'Eşli' : 'Tekli';
  if (rm.status !== 'waiting') return `${kind} · El ${rm.round}/${rm.total} · ${rm.contract}`;
  const hands = rm.custom ? `${rm.total} el` : rm.rules ? `Seçili ${rm.rules.length} el` : rm.ruleOrder === 'random' ? 'Rastgele kurallar' : `${rm.total} el`;
  const seated = rm.players.filter((p) => p.human).length;
  return `${kind} · ${hands} · ${seated}/4 oyuncu`;
}

function roomPlayers(rm: RoomSummary): string {
  if (rm.status === 'waiting') return rm.players.map((p) => (p.human ? `${p.online ? '●' : '○'} ${p.name}` : '· boş')).join('   ');
  return rm.players.map((p) => `${p.human ? (p.online ? '●' : '○') : '·'} ${p.name}${p.human ? '' : ' (bot)'} (${p.score})`).join('   ');
}

const DAY = 24 * 60 * 60_000;
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** "7 Ara" (K10 listesi). */
function dayMonth(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Son görülme: şimdi · 25 dk önce · 3 sa önce · dün · 4 gün önce (sunucu saatine göre). */
function seenText(ago: number): string {
  if (ago < 10 * 60_000) return 'şimdi';
  if (ago < 60 * 60_000) return `${Math.floor(ago / 60_000)} dk önce`;
  if (ago < DAY) return `${Math.floor(ago / (60 * 60_000))} saat önce`;
  if (ago < 2 * DAY) return 'dün';
  return `${Math.floor(ago / DAY)} gün önce`;
}

/** Küçük sarı etiket (YENİ). */
function pill(scene: Phaser.Scene, x: number, y: number, label: string) {
  const w = 64;
  const h = 26;
  const cc = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(UI.gold, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 13);
  cc.add([g, txt(scene, 0, 1, label, 13, '#3a2600', 900).setOrigin(0.5)]);
  return cc;
}


// ekran denetimi / tasarım görüntüsü için (yalnız geliştirme ve VITE_E2E derlemesi; __game ile aynı koşul)
if (import.meta.env.DEV || import.meta.env.VITE_E2E)
  Object.assign(((window as unknown as { __kutN40?: Record<string, unknown> }).__kutN40 ??= {}), {
    showTesterTools,
    showOwnerRemove,
    fetchOwnerTesters,
    setTesterTab: (k: string) => (lastTab = k),
  });
