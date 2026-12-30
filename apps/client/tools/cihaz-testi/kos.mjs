/**
 * Deneme APK'sını Firebase Test Lab'de Robo testiyle çalıştırır (.github/workflows/cihaz-testi.yml).
 *   node kos.mjs --denetle   yalnız girdileri denetler
 *   node kos.mjs <apk>       testi başlatır, bitmesini bekler, özeti koşu özetine yazar
 *
 * Depo ve koşu kayıtları herkese açık: gcloud çıktısı ham basılmaz, proje kimliği ve hizmet hesabı ayıklanır.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const EN_COK_CIHAZ = 4;
const SURELER = [2, 3, 5, 10];

/** Elle girilen cihaz listesi ve süre; bozuksa anlaşılır hata. cihazlar null: katalogdan seçilir. */
export function girdiOku(cihazlar, sure) {
  const dk = Number(sure || 3);
  if (!SURELER.includes(dk)) throw new Error(`Süre ${SURELER.join(', ')} dakikadan biri olmalı.`);
  const yazi = String(cihazlar || 'otomatik').trim();
  if (yazi.toLowerCase() === 'otomatik') return { cihazlar: null, dk };
  const liste = yazi.split(',').map((x) => x.trim()).filter(Boolean);
  for (const c of liste) if (!/^[A-Za-z0-9][\w.-]*:\d{2}$/.test(c)) throw new Error('Cihaz "model:sürüm" biçiminde yazılmalı (ör. otomatik seçimin özette gösterdiği gibi).');
  if (!liste.length || liste.length > EN_COK_CIHAZ) throw new Error(`Bir koşuda 1 ile ${EN_COK_CIHAZ} arası cihaz seçilir.`);
  if (new Set(liste).size !== liste.length) throw new Error('Aynı cihaz iki kez yazılmış.');
  return { cihazlar: liste.map((c) => ({ model: c.split(':')[0], surum: c.split(':')[1] })), dk };
}

const BOLLUK = { DEVICE_CAPACITY_HIGH: 3, DEVICE_CAPACITY_MEDIUM: 2, DEVICE_CAPACITY_LOW: 1 };

/** `models list` yanıtından bir gerçek + bir sanal telefon: önce bol bulunan, sonra yeni Android. */
export function otomatikSec(katalog) {
  const sec = (sanal) =>
    katalog
      .filter((m) => m.formFactor === 'PHONE' && (m.form === 'PHYSICAL') !== sanal && !m.accessDeniedReasons?.length)
      .filter((m) => !(m.tags ?? []).some((t) => /deprecated|preview|unstable|reduced/i.test(t)))
      .flatMap((m) =>
        (m.supportedVersionIds ?? [])
          .filter((v) => /^\d{2}$/.test(v))
          .map((surum) => {
            const c = m.perVersionInfo?.find((p) => p.versionId === surum)?.deviceCapacity;
            return { model: m.id, surum, ad: m.name, bol: c === 'DEVICE_CAPACITY_NONE' ? -1 : (BOLLUK[c] ?? 0) };
          }),
      )
      .filter((x) => x.bol >= 0)
      .sort((a, b) => b.bol - a.bol || Number(b.surum) - Number(a.surum) || a.model.localeCompare(b.model))[0];
  return [sec(false), sec(true)].filter(Boolean).map(({ model, surum }) => ({ model, surum }));
}

/** Test Lab betik çıkış kodları: firebase.google.com/docs/test-lab/android/command-line */
const KODLAR = {
  0: 'Geçti: hiçbir telefonda çökme görülmedi',
  1: 'Başlatılamadı: ağ, yetki, kapalı API ya da dolmuş günlük hak olabilir',
  2: 'Başlatılamadı: komut hatalı',
  10: 'KALDI: en az bir telefonda uygulama çöktü ya da test geçmedi',
  15: 'Belirsiz: Test Lab sonucu çıkaramadı',
  18: 'Başlatılamadı: bu telefon ve Android sürümü birlikte yok',
  19: 'İptal edildi',
  20: 'Belirsiz: Test Lab tarafında arıza',
};
export const kodAnlami = (kod) => KODLAR[kod] ?? `Bilinmeyen sonuç (${kod})`;

/** Herkese açık yere yazılabilecek hâl. */
export function ayikla(yazi, gizliler) {
  let s = String(yazi ?? '');
  for (const g of gizliler) if (g) s = s.split(g).join('***');
  return s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '***');
}

/** Sonuç bağlantısı: proje kimliği yerine "_" (Firebase hangi proje olduğunu sorar). */
export function sonucBaglantisi(cikti) {
  const m = /https:\/\/console\.firebase\.google\.com\/project\/[^/\s\]]+(\/testlab\/histories\/[\w./-]+)/.exec(String(cikti ?? ''));
  return `https://console.firebase.google.com/project/_${m ? m[1] : '/testlab/histories'}`;
}

export function ozetYaz({ kod, cihazlar, dk, satirlar, baglanti, hata }) {
  const hucre = (x) => String(x ?? '').replace(/[|\r\n]+/g, ' ').trim();
  return [
    '### Cihaz testi',
    `**${kodAnlami(kod)}**`,
    '',
    `Seçilen telefonlar (en çok ${dk} dakika): ${cihazlar.map((c) => `\`${c.model}:${c.surum}\``).join(', ')}`,
    ...(satirlar.length ? ['', '| Telefon | Sonuç | Ayrıntı |', '|---|---|---|', ...satirlar.map((r) => `| ${hucre(r.axis_value)} | ${hucre(r.outcome)} | ${hucre(r.test_details)} |`)] : []),
    '',
    `[Video, ekran görüntüsü ve kayıtlar](${baglanti}) (Firebase girişi ister, 90 gün durur; açılmazsa Firebase → Test Lab)`,
    '',
    'Bu sürüm sunucuya bağlanmaz. "Geçti" yalnız uygulamanın açıldığını ve dokunuşlarla çökmediğini gösterir.',
    ...(hata ? ['', '```', hata.slice(-1500).replaceAll('```', "'''"), '```'] : []),
    '',
  ].join('\n');
}

const jsonOku = (s) => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** Süreç çıkış kodunu döner. `gcloud(args)` → { status, stdout, stderr }. */
export function kos({ apk, env, gcloud, yaz, bas }) {
  const { cihazlar: elle, dk } = girdiOku(env.CIHAZLAR, env.SURE);
  const proje = env.KUT_TESTLAB_PROJE.trim();
  let anahtar;
  try {
    anahtar = JSON.parse(env.KUT_TESTLAB_ANAHTAR);
  } catch {
    anahtar = null;
  }
  if (!anahtar?.client_email || !anahtar.private_key) {
    yaz('### Cihaz testi başlamadı\nKUT_TESTLAB_ANAHTAR geçerli bir JSON anahtarı değil. İndirilen dosyanın içeriğinin tamamı yapıştırılmalı.\n');
    return 1;
  }
  const gizliler = [proje, anahtar.project_id, anahtar.client_email, anahtar.private_key_id, anahtar.client_id];
  for (const g of new Set(gizliler)) if (g) bas(`::add-mask::${g}`);
  const temiz = (x) => ayikla(x, gizliler);
  const durdu = (adim, r) => {
    yaz(`### Cihaz testi başlamadı\n${adim}\n\n\`\`\`\n${temiz(r.stderr).slice(-1500)}\n\`\`\`\n`);
    return 1;
  };

  const dizin = mkdtempSync(join(tmpdir(), 'kut-cihaz-'));
  try {
    const dosya = join(dizin, 'anahtar.json');
    writeFileSync(dosya, env.KUT_TESTLAB_ANAHTAR, { mode: 0o600 });
    const g = (args) => gcloud([...args, '--quiet', `--project=${proje}`], { CLOUDSDK_CONFIG: join(dizin, 'ayar') });

    const giris = g(['auth', 'activate-service-account', `--key-file=${dosya}`]);
    if (giris.status !== 0) return durdu('Anahtar kabul edilmedi.', giris);

    let cihazlar = elle;
    if (!cihazlar) {
      const k = g(['firebase', 'test', 'android', 'models', 'list', '--format=json']);
      if (k.status !== 0) return durdu('Telefon listesi alınamadı (yetki ya da kapalı API olabilir).', k);
      cihazlar = otomatikSec(jsonOku(k.stdout));
      if (!cihazlar.length) return durdu('Listede uygun telefon bulunamadı; model:sürüm elle yazılmalı.', k);
    }
    bas(`Telefonlar: ${cihazlar.map((c) => `${c.model}:${c.surum}`).join(', ')}; en çok ${dk} dakika. Bekleniyor…`);

    const r = g([
      'firebase', 'test', 'android', 'run', '--type=robo', `--app=${apk}`, `--timeout=${dk}m`, '--format=json',
      ...cihazlar.map((c) => `--device=model=${c.model},version=${c.surum},orientation=landscape`),
    ]);
    const kod = r.status ?? 1;
    yaz(ozetYaz({
      kod, cihazlar, dk,
      satirlar: jsonOku(temiz(r.stdout)),
      baglanti: sonucBaglantisi(`${r.stderr}\n${r.stdout}`),
      hata: kod === 0 || kod === 10 ? '' : temiz(r.stderr),
    }));
    bas(kodAnlami(kod));
    return kod === 0 ? 0 : 1;
  } finally {
    rmSync(dizin, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const arg = process.argv[2];
    if (arg === '--denetle') girdiOku(process.env.CIHAZLAR, process.env.SURE);
    else
      process.exitCode = kos({
        apk: arg,
        env: process.env,
        gcloud: (args, ek) => {
          const { KUT_TESTLAB_ANAHTAR: _a, KUT_TESTLAB_PROJE: _p, ...ortam } = process.env;
          const r = spawnSync('gcloud', args, { encoding: 'utf8', env: { ...ortam, ...ek }, maxBuffer: 64 * 1024 * 1024 });
          return r.error ? { status: 1, stdout: '', stderr: r.error.message } : r;
        },
        yaz: (s) => (process.env.GITHUB_STEP_SUMMARY ? appendFileSync(process.env.GITHUB_STEP_SUMMARY, s) : console.log(s)),
        bas: (s) => console.log(s),
      });
  } catch (e) {
    console.log(`::error::${e instanceof Error ? e.message : 'Bilinmeyen hata'}`);
    process.exitCode = 1;
  }
}
