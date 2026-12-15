import Phaser from 'phaser';
import { NAME_MAX, NAME_MAX_TESTER, checkNameText, nameKey, tidyName } from '@kut/core';
import { nameChangeCost, profile, saveProfile } from '../profile';
import { clearNameLost, isOwnerAccount, nickRight } from '../account';
import { checkName, claimName } from '../net/names';
import { showNotice } from './notice';
import { promptText } from './htmlPrompt';
import { playRewardedVideo } from './videoAd';

/**
 * İsim değiştirme (İstişare §15 C8): ilk belirleme ücretsiz; sonraki değişiklikler 1, 2,
 * en fazla 3 kısa video ister. Profil ve online lobi aynı akışı kullanır.
 * §61: ad sunucuda benzersiz. Yazarken canlı denetim ("uygun ✓" / "alınmış ✗" + boş öneriler);
 * ad 7 günde bir değişir. Sunucu eskiyse (uç yok) ad bugünkü gibi yalnız cihazda değişir.
 * free: ad daha eski bir hesaba geçti (YENİ AD SEÇ) — video yok, değiştirme hakkından düşmez.
 * gift: kayıtlı hesabın bir kerelik ücretsiz hakkı (ilk öneriyi değiştirmeden geçti) — video yok, sayılmaz.
 * İsim değiştiyse true döner.
 */
export async function renamePlayer(scene: Phaser.Scene, bubbleAt: { x: number; y: number }, o: { free?: boolean } = {}): Promise<boolean> {
  void bubbleAt;
  const p = profile();
  const gift = !o.free && nickRight() !== null;
  const cost = o.free || gift ? 0 : nameChangeCost();
  let server = true;
  const v = await promptText({
    title: o.free ? 'YENİ ADIN' : 'Oyuncu adın',
    value: p.name,
    maxLength: p.tester ? NAME_MAX_TESTER : NAME_MAX,
    okLabel: cost ? `${cost} video izle · Kaydet` : 'Kaydet',
    note: o.free
      ? 'Yeni adını ücretsiz seç (video yok).'
      : gift
        ? 'Bu kez ücretsiz: adını bir kez videosuz değiştirebilirsin.'
      : cost
        ? `İsim değiştirmek ${cost} kısa video ister (en fazla 3).`
        : p.tester
          ? 'Test oyuncusu: isim değiştirme ücretsiz.'
          : 'İlk isim belirleme ücretsiz.',
    foot: 'Ad 7 günde bir değişir · bıraktığın ad 30 gün kimseye verilmez',
    check: async (s) => {
      // kendi bugünkü adın (sunucunun verdiği "Oyuncu 892" dahil): süzgeçten önce, nötr yazı (§65 gözlem)
      if (!o.free && tidyName(s) === p.name) return { ok: false, text: 'Şu anki adın', muted: true };
      const t = checkNameText(s, { owner: isOwnerAccount(), tester: !!p.tester });
      if (!t.ok) return { ok: false, text: t.message };
      if (nameKey(t.name) === nameKey(p.name) && !o.free) {
        return t.name === p.name ? { ok: false, text: 'Şu anki adın', muted: true } : { ok: true, text: 'Yazılışı değişir ✓' };
      }
      const r = await checkName(t.name, o.free, gift);
      if (r.kind === 'unsupported') {
        server = false;
        return { ok: true, text: '' };
      }
      if (r.kind === 'offline') return { ok: false, text: 'Sunucuya ulaşılamadı — ad değiştirmek için bağlantı gerekli' };
      if (r.kind === 'ok') return { ok: true, text: 'uygun ✓ · arkadaşlarının listesinde adın hemen değişir' };
      return { ok: false, text: r.reason === 'taken' ? (r.suggestions.length ? 'alınmış ✗ (ya da çok benzeri) · şunlar boş:' : 'alınmış ✗ · bu ad ya da çok benzeri başkasında') : r.message, suggestions: r.suggestions };
    },
  });
  const t = v ? checkNameText(v, { owner: isOwnerAccount(), tester: !!p.tester }) : null;
  const name = t?.ok ? t.name : null;
  if (!name || name === p.name) return false;
  for (let i = 0; i < cost; i++) {
    const ok = await playRewardedVideo(scene, `İsim değişikliği · ${i + 1}/${cost}`, false);
    if (!ok) {
      showNotice(scene, 'warn', 'Video yarıda kaldı — isim değişmedi');
      return false;
    }
  }
  let finalName = name;
  if (server) {
    const r = await claimName(name, o.free, gift);
    if (!r.ok && r.status !== 404) {
      showNotice(scene, 'warn', r.message);
      return false;
    }
    if (r.ok) finalName = r.name;
  }
  if (p.nameSet && !o.free && !gift) p.nameChanges++;
  p.nameSet = true;
  p.name = finalName;
  saveProfile();
  if (o.free) clearNameLost();
  return true;
}
