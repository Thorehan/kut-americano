import { authStatus, loginName, movedAway, sessionDropped, shortAccountId, syncState } from '../account';
import { UI } from '../layout';
import { saglayiciAdlari } from '../koruKural';
import { profile } from '../profile';
import { VERSION_LABEL } from '../update';
import { linkedProviders, providerName, shownProviders } from './saglayici';
import type { RowSpec } from './settingRows';

/** Ayarlar'ın içeriği: hangi sayfada hangi satır, hangi durumda ne yazar (çizim: ui/settings.ts). */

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
  /** Mesaj formu. */
  yapimciyaYaz: () => void;
  /** Yapımcının gelen kutusu; `onYeni`: bakılmamış iş sayısı. */
  gelenKutusu: (onYeni: (n: number) => void) => void;
  closed: () => void;
}

const ROW_MIN = 88;
const ROW_PAD = 26;
/** Sıkışan listede içeriğin üstünde ve altında kalan en az boşluk (toplam). */
const ROW_TIGHT = 8;

/** Satır boyları: içeriğe göre; toplam `maxH`'yi aşarsa boşluklar eşit kısılır. */
export function listHeights(contents: number[], maxH = Infinity): number[] {
  const hs = contents.map((c) => Math.max(ROW_MIN, Math.round(c) + ROW_PAD));
  const over = hs.reduce((a, b) => a + b, 0) - maxH;
  if (over <= 0) return hs;
  const spare = hs.map((h, i) => h - Math.round(contents[i]) - ROW_TIGHT);
  const all = spare.reduce((a, b) => a + b, 0);
  return hs.map((h, i) => h - Math.min(spare[i], Math.ceil((over * spare[i]) / all)));
}

/** Yedeklemenin durduğu hâller: oyuncudan bir şey bekleniyor. */
export function cloudTrouble(): 'signedOut' | 'dropped' | null {
  return authStatus() === 'signedOut' ? 'signedOut' : sessionDropped() ? 'dropped' : null;
}

/** Hesap kutusunun alt yazısı: yedeğin hâli, durduysa sarı uyarı. */
export function accountDoor(): { text: string; color: string; warn: boolean } {
  const trouble = cloudTrouble();
  if (movedAway() || trouble === 'dropped') return { text: 'Yedek durdu', color: UI.goldHex, warn: true };
  if (trouble === 'signedOut') return { text: 'Giriş yap', color: UI.goldHex, warn: true };
  const st = syncState();
  if (st === 'synced') return { text: 'Yedek açık ✓', color: UI.greenHex, warn: false };
  return { text: st === 'offline' ? 'Bağlantı yok' : 'Yedekleniyor', color: UI.muted, warn: false };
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

export function accountRows(k: SettingsHooks, openMine: () => void): RowSpec[] {
  const st = authStatus();
  const account: RowSpec[] =
    st === 'off' || (st === 'signedOut' && !loginName()) // parolasız hesap: alttaki yedek satırı girişe götürür
      ? []
      : [
          {
            title: 'Hesabım',
            sub: st === 'guest' ? 'Online oynamak için kısa bir kayıt yeter' : st === 'signedOut' ? 'İlerlemen duruyor, yeniden giriş yap' : loginName() ? 'Giriş adı, e-posta, parola, çıkış' : 'Bağlı hesabın, oyun adın, çıkış',
            right: st === 'registered' ? undefined : { kind: 'status', text: st === 'guest' ? 'Tamamlanmadı' : 'Oturum kapandı', color: UI.goldHex },
            run: openMine,
          },
        ];
  return [
    ...account,
    cloudRow(k),
    ...protectRow(k),
    // ileride dağıtılacak kodlar + test oyuncusu kodu
    { title: 'Hediye kodu', run: k.giftCode },
    // §61: anahtarlar Arkadaşlar → Ekle'de; buradan kısayol
    { title: 'Arkadaş gizliliği', sub: 'Arkadaşlar penceresinde açılır', run: k.friendPrivacy },
    // mağaza kuralı: hesap uygulama içinden silinebilmeli
    {
      title: 'Hesabı sil',
      danger: true,
      sub: st === 'registered' && loginName() ? 'Hesabın ve ilerlemen silinir, parolan istenir' : 'Hesabın ve ilerlemen silinir',
      right: { kind: 'button', text: 'Sil', run: k.deleteAccount, color: UI.red },
    },
  ];
}

/** `yaz`: mesaj formu açık (sunucu ayarı ve gizlilik metni). */
export function helpRows(k: SettingsHooks, tipsAgain: () => void, yaz = false): RowSpec[] {
  return [
    { title: 'Nasıl Oynanır', run: k.howTo },
    { title: 'Öğretici', sub: 'Oynayarak adım adım öğren', run: k.tutorial },
    // uzun/kısa öğretici buna göre önerilir (§26 A1)
    { title: 'Deneyim', sub: 'Öğretici buna göre önerilir', run: k.experience },
    { title: 'İpuçlarını yeniden göster', run: tipsAgain },
    ...(yaz ? [{ title: 'Yapımcıya yaz', sub: 'Hata, öneri ya da soru', run: k.yapimciyaYaz }] : []),
  ];
}

/** Hakkında listesinin altındaki telif satırı. */
export const TELIF = '© 2026 Küt: Kural Okey · Tüm hakları saklıdır';

export interface KutuSatiri {
  /** Bakılmamış iş; null: sayı okunamadı. */
  yeni: number | null;
  onYeni: (n: number) => void;
}

/** `kutu`: yalnız yapımcıda ve sunucu ayarı açıkken verilir. `gizlilik`: metni açar (metin yayınlanmadıysa null, satır çizilmez). */
export function aboutRows(k: SettingsHooks, kutu: KutuSatiri | null = null, gizlilik: (() => void) | null = null): RowSpec[] {
  const rows: RowSpec[] = [{ title: 'Sürüm', right: { kind: 'status', text: VERSION_LABEL, color: UI.cream } }];
  if (gizlilik) rows.push({ title: 'Gizlilik metni', sub: 'Hangi bilgiler tutulur, nasıl silinir', run: gizlilik });
  // yalnız test oyuncularına görünür, şifre sorar
  if (profile().tester) rows.push({ title: 'Test araçları', sub: 'Yalnız test oyuncularında görünür', run: k.testTools });
  if (kutu) rows.push({ title: 'Gelen kutusu', sub: 'Yalnız yapımcıda görünür', ...(kutu.yeni ? { right: { kind: 'status', text: `${kutu.yeni} yeni`, color: UI.goldHex } as const } : {}), run: () => k.gelenKutusu(kutu.onYeni) });
  return rows;
}
