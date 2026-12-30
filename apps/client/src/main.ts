import { enablePosta } from './posta';
import Phaser from 'phaser';
import { CAP_CUSTOM, CAP_GIFT, CAP_OKEY_MAIL, CAP_PAUSE } from '@kut/core';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './fonts/caveat.css'; // K21 puan tablosu başlığı; açılışta yüklenmez (yalnız tanım)
import { LobbyScene } from './scenes/LobbyScene';
import { MenuScene } from './scenes/MenuScene';
import { PreviewScene } from './scenes/PreviewScene';
import { ProfileScene } from './scenes/ProfileScene';
import { TableScene } from './scenes/TableScene';
import { SpectateScene } from './scenes/SpectateScene';
import { GAME_H, GAME_W, RENDER_SCALE } from './layout';
import { installPageBackdrop } from './pageBackdrop';
import { setupNative } from './native';
import { initAccount } from './account';
import { adresAcilisi } from './adresTasima';
import { guestProgress } from './ui/login';
import { enableClientCap } from './net/connection';
import { hesapKapisi } from './net/gizlilikKayit';
import { GIZLILIK_YAYINDA, siradakiGizlilik } from './gizlilik';
import { initGifts } from './net/hediye';
import { initParca } from './parcaBag';
import { initFriends } from './net/friends';
import { initBadgeSources } from './rozetKaynak';
import { initEconomy } from './net/economy';
import { promptText, setPromptInputGuard } from './ui/htmlPrompt';
import { bootDone, bootStep } from './boot';
import { startUpdateChecks } from './update';
import { installInkFit } from './ui/inkFit';
import { installViewportFit } from './viewportFit';

// §75: yazılar kendi kutusunda kesilmesin (bütün Phaser yazıları; oyun kurulmadan önce)
installInkFit();
// yükleme ekranı (§36 C3): betik indi ve çalıştı
bootStep(0.25);
// sürüm denetimi (§36 A2): açılışta, sekme öne gelince, 5 dk'da bir; mobil uygulamada kapalı
startUpdateChecks();

/** Yazı tipi yüklenmeden taş dokuları çizilmesin (sayılar yanlış fontla çıkmasın). */
async function loadFonts() {
  // K31: Türkçe harfler (ğ ş ı İ) ayrı dosyada (latin-ext); örnek metinle o dosya da baştan, paralel iner
  const wait = Promise.all(['700', '800', '900'].map((w) => document.fonts.load(`${w} 32px Nunito`, 'Aa1 ğşıİ')));
  await Promise.race([wait, new Promise((r) => setTimeout(r, 2500))]);
}

// N14: oyun kutusu görünen alana oturur (iOS çubukları, döndürme); oyun kurulunca ölçek de yenilenir
let gameRef: Phaser.Game | null = null;
installViewportFit(() => gameRef);

void loadFonts().then(() => {
  bootStep(0.55); // yazı tipleri
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: GAME_W * RENDER_SCALE,
    height: GAME_H * RENDER_SCALE,
    backgroundColor: '#0a2a2e',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' },
    input: { activePointers: 2 },
    // K31: oyunda preFX/postFX yok (ui/glow.ts, §63 D1); açılışta FX gölgelendiricileri derlenmesin
    disablePreFX: true,
    disablePostFX: true,
    // ?onizleme → bitiş ekranları önizlemesiyle açılır
    scene: new URLSearchParams(location.search).has('onizleme')
      ? [PreviewScene, MenuScene, LobbyScene, ProfileScene, TableScene, SpectateScene]
      : [MenuScene, LobbyScene, ProfileScene, TableScene, PreviewScene, SpectateScene],
  });
  gameRef = game;
  // K24: tuvalin dışı da sahnenin zeminiyle dolar (iPhone yanları/altı, iPad üstü/altı)
  installPageBackdrop(game);
  bootStep(0.7); // dokular ve ilk sahne hazırlanıyor
  // ilk sahne kuruldu (menü dokuları çizildi) → ilk kare ekrana gelince yükleme ekranı solar
  game.events.once(Phaser.Core.Events.READY, () => {
    bootStep(0.9);
    game.events.once(Phaser.Core.Events.POST_RENDER, () => bootDone());
  });
  setupNative(game);
  // HTML pencere (isim, hediye kodu, oda kodu) açıkken oyun dokunuşları almasın
  setPromptInputGuard((open) => {
    game.input.enabled = !open;
  });
  // anonim hesap + bulut yedeği (sessizce; bağlantı yoksa oyun aynen çalışır)
  enablePosta(); // posta kutusu ekranı var: davet ödülü ve KP'li kod kutuya düşer (N23)
  // yeni oyuncunun hesabı gizlilik bilgilendirmesinden sonra açılır (ekran: MenuScene)
  if (GIZLILIK_YAYINDA) hesapKapisi(() => siradakiGizlilik() === 'ilk');
  // oyunun eski / yeni adresi: sunucu aktarmayı duyurmadıkça etkisiz
  adresAcilisi(() => !!guestProgress());
  initAccount();
  // arkadaşlar: liste + çevrimiçi durum (§54 K8; eski sunucuda kendiliğinden kapalı kalır)
  initFriends();
  // sunucu bilgisiyle açılan rozetler (İlk Arkadaş, Ay Yolcusu)
  initBadgeSources();
  // online masa ekonomisi (ücret, pot, iade) KP'ye uygulama genelinde işlenir
  initEconomy();
  // §82 Faz 3: özel eller açık; yetenek ilk bağlantıdan önce bildirilir. Kapatmak için bu satırı kaldırmak yeter.
  enableClientCap(CAP_CUSTOM);
  // online oyunu durdurma ekranı hazır (PauseView): bildirilince sunucu durdurma alanlarını gönderir
  enableClientCap(CAP_PAUSE);
  // okeyle bitiş ödülü posta kutusundan alınır (profile.ts endReward): sunucu okeyMail gönderince KP burada eklenmez
  enableClientCap(CAP_OKEY_MAIL);
  // masada hediye: gönderme, gösterme ve ödeme hazır
  enableClientCap(CAP_GIFT);
  initGifts();
  // parça kutuları (K15): sunucu açana kadar hiçbir ekranda izi yok
  initParca();
  // Geliştirme sırasında konsoldan erişim için (prod build'de yok; VITE_E2E=1 ile yapılan yerel deneme derlemesinde var).
  if (import.meta.env.DEV || import.meta.env.VITE_E2E) {
    (window as unknown as { __game: Phaser.Game }).__game = game;
    // K25a ekran denetimi: HTML pencereleri derlenmiş sürümde de açabilsin (yalnız yerel deneme derlemesi)
    (window as unknown as { __kutPrompt: typeof promptText }).__kutPrompt = promptText;
  }
  // Cihaz testi: oyun kendi kendine oynar. Bayrağı yalnız sanal telefon iş akışı verir; yayın derlemesinde ne satır ne dosya bulunur.
  if (import.meta.env.VITE_KENDI_OYNA) void import('./kendiOyna').then((m) => m.basla(game));
});
