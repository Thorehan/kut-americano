import { VOICE_DELAY, VoiceLoader, emoteBackGain, peakOf, voiceGain } from './emoteVoice';

/**
 * Dosyasız, WebAudio ile üretilen ses efektleri + titreşim.
 *
 * Ses dili "kahvehane": sadece fiziksel sesler — kemik/bakalit taşın ahşap masaya konması,
 * masaya vuruş, sıçrayan taşlar, tok damga. Müzikal nota yok. Doğal duyulsun diye:
 *  - taş sesleri saf ton değil, filtrelenmiş kısa bir darbe + gövde rezonansı (fiziksel model),
 *  - hepsi kısa, karanlık bir oda yankısından geçer (kuru/steril değil).
 * Sürekli çalan hiçbir şey yoktur: ses bitince grafik sessizdir (arka plan hışırtısı yok).
 */
class Sfx {
  private ctx: AudioContext | null = null;
  /** Kuru yol (doğrudan). */
  private out: GainNode | null = null;
  /** Yankı gönderimi. */
  private wet: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;
  /** K22 ön ses dosyaları: indirme + çözülmüş sesler (anahtar → ses, kazanç). */
  private voices = new VoiceLoader();
  private voice = new Map<string, { buf: AudioBuffer; gain: number }>();

  constructor() {
    this.voices.onBytes = () => this.decodeVoices();
    try {
      this.muted = localStorage.getItem('kut-muted') === '1';
    } catch {
      /* depolama yok */
    }
  }

  /** İlk dokunuşta çağrılmalı (tarayıcılar sesi kullanıcı etkileşimi olmadan başlatmaz). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const c = new AC();
      this.ctx = c;
      // ana zincir: kuru + yankı → yumuşatıcı → sınırlayıcı (sadece tepe; sessizliği yükseltmez)
      const bus = c.createGain();
      bus.gain.value = 0.6;
      const soften = c.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 7000;
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -4;
      limit.knee.value = 6;
      limit.ratio.value = 8;
      limit.attack.value = 0.003;
      limit.release.value = 0.15;
      bus.connect(soften).connect(limit).connect(c.destination);

      const dry = c.createGain();
      dry.connect(bus);
      this.out = dry;

      // kısa, karanlık oda yankısı (üretilmiş dürtü tepkisi)
      const verb = c.createConvolver();
      verb.buffer = this.impulse(c, 0.9, 3.2);
      const verbTone = c.createBiquadFilter();
      verbTone.type = 'lowpass';
      verbTone.frequency.value = 3200;
      const wetGain = c.createGain();
      wetGain.gain.value = 0.22;
      const send = c.createGain();
      send.connect(verb).connect(verbTone).connect(wetGain).connect(bus);
      this.wet = send;

      // beyaz gürültü (darbe ve fırça sesleri için; her seferinde kısa pencere kullanılır)
      const len = Math.floor(c.sampleRate * 1);
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.decodeVoices();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Üstel sönen stereo gürültü → yankı dürtüsü. */
  private impulse(c: AudioContext, sec: number, decay: number) {
    const len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  /** Uygulama arka plana gidince sesi durdur (pil ve diğer uygulamalar için); öne gelince devam. */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (!m) this.voices.unmuted();
    try {
      localStorage.setItem('kut-muted', m ? '1' : '0');
    } catch {
      /* depolama yok */
    }
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || !this.out || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /** Bir sesi kuru yola ve (isteğe bağlı oranda) yankıya bağlar. */
  private route(node: AudioNode, send = 0.3) {
    node.connect(this.out!);
    if (send > 0 && this.wet) {
      const s = this.ctx!.createGain();
      s.gain.value = send;
      node.connect(s).connect(this.wet);
    }
  }

  // ------------------------------------------------------------ yapı taşları

  /** Kısa, filtrelenmiş gürültü darbesi (vuruş/temas). */
  private burst(when: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1, send = 0.2) {
    const c = this.ready();
    if (!c || !this.noise) return;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g);
    this.route(g, send);
    src.start(t, Math.random() * 0.8, dur + 0.05);
  }

  /** Sönümlü sinüs (rezonans / kısmi ses). */
  private partial(freq: number, when: number, dur: number, gain: number, send = 0.3, attack = 0.003) {
    const c = this.ready();
    if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    this.route(g, send);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Taşın ahşap masaya konması: tık (temas) + taşın gövde tınısı + masanın tok sesi. */
  private clack(gain = 1, when = 0, pitch = 1) {
    gain *= 2.8;
    const j = pitch * (1 + (Math.random() - 0.5) * 0.12);
    this.burst(when, 0.018, 0.22 * gain, 'bandpass', 3200 * j, 1.4, 0.12);
    this.partial(1650 * j, when, 0.045, 0.05 * gain, 0.15, 0.001);
    this.partial(920 * j, when, 0.07, 0.07 * gain, 0.15, 0.001);
    this.partial(170 * j, when, 0.09, 0.16 * gain, 0.1, 0.002);
  }

  /** Timpani: derin, hafif aşağı kayan gövde + deri vuruşu. */
  private timpani(freq: number, when = 0, gain = 0.3) {
    const c = this.ready();
    if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.04, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    o.connect(g);
    this.route(g, 0.4);
    o.start(t);
    o.stop(t + 1.4);
    this.partial(freq * 1.5, when, 0.5, gain * 0.25, 0.3);
    this.burst(when, 0.06, gain * 0.35, 'lowpass', 900, 0.7, 0.3);
  }

  /**
   * Yumuşak koyma: taş keçeye/ıstakaya usulca konur. Kulağı yoran tiz temas tıkı yok;
   * sadece boğuk orta frekans ve kısa gövde sesi. Her hamlede çalar, bu yüzden kısık.
   */
  private tap(gain = 1, when = 0, pitch = 1) {
    const j = pitch * (1 + (Math.random() - 0.5) * 0.1);
    this.burst(when, 0.025, 0.09 * gain, 'bandpass', 1300 * j, 0.8, 0.08);
    this.partial(480 * j, when, 0.05, 0.035 * gain, 0.08, 0.002);
    this.partial(150 * j, when, 0.07, 0.07 * gain, 0.05, 0.003);
  }

  /** Masaya tok bir vuruş: gövde gümbürtüsü + ahşap titreşimi + kısa boğuk darbe. */
  private thump(gain = 1, when = 0, low = 92) {
    this.partial(low, when, 0.32, 0.32 * gain, 0.25, 0.002);
    this.partial(low * 2.23, when, 0.18, 0.12 * gain, 0.25, 0.002);
    this.burst(when, 0.09, 0.3 * gain, 'lowpass', 650, 0.7, 0.25);
  }

  /** Masadaki birkaç taşın sıçrayıp yerine oturması. */
  private rattle(n: number, when: number, gain = 0.12, spread = 0.05) {
    for (let i = 0; i < n; i++) {
      const g = gain * (1 - (i / n) * 0.6);
      this.clack(g, when + i * spread + Math.random() * 0.02, 1.05 + Math.random() * 0.35);
    }
  }

  // ------------------------------------------------------------ oyun sesleri
  // Hepsi fiziksel: taş, masa, ahşap. Müzikal nota (marimba, fanfar, çan) yok.

  /** Taşın masaya konması (her hamle): yumuşak ve kısık. Sert vuruş sadece bitişte. */
  tok() {
    this.tap(2.5);
  }
  /** Pere inen taşın yerine oturması (sırayla; her taşta perde biraz yükselir, §26 G3). */
  place(i = 0) {
    this.tap(1.6, 0, 1 + Math.min(i, 8) * 0.035);
  }
  /** Taş seçme / buton: çok hafif, kuru tık. */
  select() {
    this.burst(0, 0.014, 0.28, 'bandpass', 4200, 2, 0.05);
    this.partial(2100, 0, 0.035, 0.06, 0.05, 0.001);
  }
  /** Desteden çekme: taş keçeden kayar ve elde durur. */
  draw() {
    this.burst(0, 0.14, 0.035, 'bandpass', 1500, 0.9, 0.1);
    this.tap(0.9, 0.13, 1.05);
  }
  /** Taşların karılması / dağıtılması: birbirine çarpan taşlar. */
  shuffle() {
    for (let i = 0; i < 9; i++) this.tap(0.5 + Math.random() * 0.4, i * 0.055 + Math.random() * 0.03, 0.85 + Math.random() * 0.35);
  }
  /** Yan taş isteği / küçük bildirim: iki hafif taş tıkı. */
  pop() {
    this.tap(1.2, 0, 1.1);
    this.tap(1, 0.09, 1.25);
  }
  /** Okeyi alma: taş yerine oturur, okey çekilip alınır. */
  swap() {
    this.tap(1.4, 0, 0.95);
    this.burst(0.07, 0.1, 0.03, 'bandpass', 1700, 0.9, 0.1);
    this.tap(1.1, 0.17, 1.1);
  }
  /** Kural açma / ödül: perin taşları art arda masaya dizilir. */
  chime() {
    [0, 0.07, 0.14, 0.21].forEach((t, i) => this.tap(1.1 + i * 0.1, t, 0.95 + i * 0.04));
  }
  /** Sıra sende: masaya iki hafif parmak vuruşu ("tık tık"). */
  turn() {
    this.thump(0.25, 0, 140);
    this.tap(0.9, 0, 0.8);
    this.thump(0.22, 0.13, 140);
    this.tap(0.8, 0.13, 0.8);
  }
  /** Uyarı: boğuk, alçak tek vuruş. */
  error() {
    this.thump(0.4, 0, 78);
    this.clack(0.25, 0, 0.6);
  }
  /** Kazanma (oyun sonu / öğretici / mağaza): taş vuruşu + dökülen çipler. */
  win() {
    this.finish(true);
    this.coins(0.25, 8);
  }
  /** Mağazada alım damgası: ahşaba basılan kısa, tok mühür (el kazanma ve okeyle bitiş seslerinden ayrı). */
  alim() {
    this.thump(0.55, 0, 104);
    this.tap(1.5, 0, 0.8);
    this.clack(0.32, 0.01, 0.82);
  }
  /** Parça kutusunun kapağı: ahşap oluğunda kayan tahta, sonunda tok bir durma (~0,5 sn). */
  kapak() {
    for (let i = 0; i < 6; i++) this.burst(i * 0.07, 0.11, 0.05 + i * 0.006, 'bandpass', 620 + i * 45, 1.1, 0.1);
    this.partial(140, 0.44, 0.12, 0.1, 0.15, 0.002);
    this.tap(1.4, 0.44, 0.7);
  }
  lose() {
    this.thump(0.8, 0, 85);
  }

  /**
   * Normal bitiş (okeysiz): son taş masanın ortasına vurulur — müzik yok.
   * mine=false (başkası bitirdi) biraz daha hafif.
   */
  finish(mine = true) {
    const k = mine ? 1 : 0.7;
    this.clack(0.95 * k, 0, 0.72);
    this.thump(k, 0);
    this.rattle(4, 0.05, 0.12 * k);
  }

  /** Okey ile bitiş (×2): okey taşı daha ağır vurulur, masa sarsılır, taşlar sıçrar. */
  fanfare() {
    this.clack(1.1, 0, 0.66);
    this.thump(1.25, 0, 82);
    this.timpani(73, 0, 0.18);
    this.rattle(6, 0.05, 0.14);
  }

  /** Çift Eli'nde okey (×4): aynı vuruş, damga anında ikinci bir tok darbe gelir (doubleUp). */
  fanfareRoyal() {
    this.fanfare();
  }

  /**
   * Çift okey (×4): iki okeyin çarpışması (taş darbesi + timpani), ardından sadece
   * masadaki taşların sıçrayıp oturması — müzik yok. Çift Eli'nde çarpışma biraz daha ağır.
   */
  doubleOkey(royal = false) {
    const hit = 0.5; // görseldeki çarpışma anı
    this.clack(0.6, hit - 0.01, 0.8);
    this.timpani(73, hit, royal ? 0.4 : 0.34);
    this.thump(royal ? 0.9 : 0.7, hit, 80);
    this.rattle(7, hit + 0.06, 0.13, 0.045);
  }

  /** Dökülen çipler: birbirine çarpan küçük taş sesleri. */
  coins(when = 0, n = 10) {
    for (let i = 0; i < n; i++) this.tap(0.6 + Math.random() * 0.4, when + i * 0.06 + Math.random() * 0.03, 1.3 + Math.random() * 0.4);
  }

  /** Çarpan damgası: tok "güm". */
  stamp() {
    this.timpani(82, 0, 0.26);
    this.clack(0.55, 0, 0.7);
  }

  /** Çift Eli çarpanı ikiye katlanınca: ikinci, daha ağır damga. */
  doubleUp() {
    this.timpani(65, 0, 0.3);
    this.thump(0.8, 0, 70);
    this.clack(0.6, 0, 0.62);
  }

  // ------------------------------------------------------------ K22 emote ön sesi (dosyadan)

  /** Menü kurulunca çağrılır: ön ses dosyaları boşta indirilir; sessiz kipte indirilmez (bkz. emoteVoice.ts). */
  loadEmoteVoices() {
    this.voices.start(this.muted);
  }

  /** İndirilen baytları çözer (ses bağlamı ilk dokunuşta kurulur; ondan önce gelenler bekler). */
  private decodeVoices() {
    const c = this.ctx;
    if (!c) return;
    for (const [key, bytes] of this.voices.take())
      try {
        // geri çağrılı biçim: eski Safari'de söz (Promise) dönmez
        void c.decodeAudioData(
          bytes,
          (buf) => this.voice.set(key, { buf, gain: voiceGain(peakOf(buf.getChannelData(0))) }),
          () => {
            /* bozuk / çözülemeyen dosya: yalnız arka ses çalar */
          },
        );
      } catch {
        /* çözülemedi */
      }
  }

  /**
   * K22 tek kaynak: emote'un ön sesi (gerçek kayıt). Dosyası yoksa ya da henüz inmediyse çalmaz, false döner;
   * o zaman yalnız arka ses duyulur. Çalarsa arka sesten VOICE_DELAY sonra, dosyanın düzeyinden bağımsız VOICE_PEAK tepesinde.
   */
  emoteVoice(key: string): boolean {
    const c = this.ready();
    const v = this.voice.get(key);
    if (!c || !v || v.gain <= 0) return false;
    const src = c.createBufferSource();
    src.buffer = v.buf;
    const g = c.createGain();
    g.gain.value = v.gain;
    src.connect(g);
    this.route(g, 0.12);
    src.start(c.currentTime + VOICE_DELAY);
    return true;
  }

  // ------------------------------------------------------------ K22 emote sesleri
  // Aynı fiziksel dil: masaya vuruş, taş tıkı, el, çay bardağı. Hepsi kısa (≤ 0,8 sn), oyun seslerinden kısık.
  // Her emote için iki aday (a / b); kullanıcı dinleyip seçene kadar EMOTE_SOUND geçerli.

  /**
   * Çizimli emote'un sesi (key: emoteArt anahtarı): ön ses (emoteVoice, dosya varsa) + arka ses (fiziksel aday,
   * ön ses varsa EMOTE_BG, yoksa tam düzeyde). Ayarlar'daki ses düğmesine uyar (ready).
   */
  emote(key: string, v: EmoteSound = EMOTE_SOUND) {
    const c = this.ready();
    if (!c) return;
    // arka ses: aynı fiziksel sesler, düzeyi ayarlı bir ara yoldan (kuru + yankı oranı korunur)
    const out = this.out!;
    const wet = this.wet;
    const level = emoteBackGain((this.voice.get(key)?.gain ?? 0) > 0);
    const bg = c.createGain();
    bg.gain.value = level;
    bg.connect(out);
    let bgWet: GainNode | null = null;
    if (wet) {
      bgWet = c.createGain();
      bgWet.gain.value = level;
      bgWet.connect(wet);
    }
    this.out = bg;
    this.wet = bgWet;
    try {
      this.emoteBack(key, v);
    } finally {
      this.out = out;
      this.wet = wet;
    }
    this.emoteVoice(key);
  }

  /** Arka katman: bugünkü fiziksel emote sesi (adaylar a / b). */
  private emoteBack(key: string, v: EmoteSound) {
    const k = 0.8;
    switch (`${key}:${v}`) {
      // Selam: masaya iki hafif parmak vuruşu | taş keçede kayar, tık
      case 'selam:a':
        this.tap(1.1 * k, 0, 1.25);
        this.tap(0.9 * k, 0.12, 1.4);
        break;
      case 'selam:b':
        this.burst(0, 0.12, 0.03 * k, 'bandpass', 1900, 0.9, 0.1);
        this.tap(1.2 * k, 0.11, 1.3);
        break;
      // Gülme: "hı hı hı" ritminde yükselen üç taş tıkı | kıkırdayan küçük taşlar
      case 'gul:a':
        [0, 0.11, 0.22].forEach((t, i) => this.tap((1.2 - i * 0.15) * k, t, 1.2 + i * 0.12));
        break;
      case 'gul:b':
        this.rattle(5, 0, 0.13 * k, 0.07);
        break;
      // Düşünme: masada ağır ağır parmak trampet | iki tok, aralıklı vuruş
      case 'dusun:a':
        [0, 0.17, 0.34].forEach((t, i) => this.tap((0.9 - i * 0.1) * k, t, 0.7 - i * 0.03));
        break;
      case 'dusun:b':
        this.thump(0.16 * k, 0, 150);
        this.tap(0.8 * k, 0, 0.75);
        this.thump(0.14 * k, 0.45, 150);
        this.tap(0.7 * k, 0.45, 0.72);
        break;
      // Şaşırma: kısa hava "fıs"ı + sıçrayış tıkı | taş zıplar, iner
      case 'vay:a':
        this.whoosh(0, 0.22, 0.05 * k, 900, 2600);
        this.tap(1.2 * k, 0.2, 1.35);
        break;
      case 'vay:b':
        this.tap(0.9 * k, 0, 1.1);
        this.clack(0.25 * k, 0.3, 1.2);
        break;
      // Sinir "Of be!": yumruk masaya (çizimdeki çarpma anı, döngünün 0,55'i) | iki kez, ikincisi ağır
      case 'sinir:a':
        this.thump(0.3 * k, 0.66, 88);
        this.clack(0.25 * k, 0.66, 0.7);
        this.rattle(3, 0.7, 0.09 * k);
        break;
      case 'sinir:b':
        this.thump(0.22 * k, 0.3, 100);
        this.thump(0.45 * k, 0.66, 84);
        this.rattle(4, 0.7, 0.08 * k);
        break;
      // Çay: kaşık bardakta üç kez döner + tabağa konur | tek şıngırtı + yudum
      case 'cay:a':
        [0, 0.12, 0.24].forEach((t, i) => this.glass(0.05 * k * (1 - i * 0.15), t, 1 + i * 0.02));
        this.tap(0.9 * k, 0.5, 1.15);
        break;
      case 'cay:b':
        this.glass(0.09 * k, 0, 1);
        this.burst(0.72, 0.22, 0.04 * k, 'bandpass', 2400, 1.6, 0.08);
        break;
      // Alkış: dört el çırpma (çizimde ellerin birleştiği anlar) | alkış + konfeti tıkırtısı
      case 'bravo:a':
        [0, 0.225, 0.45, 0.675].forEach((t) => this.clap(0.6 * k, t));
        break;
      case 'bravo:b':
        [0, 0.225, 0.45].forEach((t) => this.clap(0.5 * k, t));
        this.coins(0.2, 5);
        break;
      // Eyvah: taşlar devrilir, iner | tek taş düşer, sallanıp durur
      case 'eyvah:a':
        for (let i = 0; i < 5; i++) this.clack(0.16 * k * (1 - i * 0.12), i * 0.06 + Math.random() * 0.015, 1.1 - i * 0.08);
        break;
      case 'eyvah:b':
        [0, 0.13, 0.22, 0.28, 0.32].forEach((t, i) => this.tap((1.3 - i * 0.22) * k, t, 1.1));
        break;
      // Üzülme "Ah be…": omuz düşer (boğuk tok) + iç çekiş | taş usulca, ağır konur
      case 'ahbe:a':
        this.thump(0.55 * k, 0, 72);
        this.burst(0.05, 0.45, 0.035 * k, 'lowpass', 700, 0.6, 0.15);
        break;
      case 'ahbe:b':
        this.burst(0, 0.2, 0.025 * k, 'bandpass', 1100, 0.8, 0.1);
        this.tap(1.1 * k, 0.2, 0.6);
        break;
    }
  }

  /** Hava "fıs"ı: frekansı yükselen kısa gürültü. */
  private whoosh(when: number, dur: number, gain: number, from: number, to: number) {
    const c = this.ready();
    if (!c || !this.noise) return;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g);
    this.route(g, 0.15);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  /** El çırpma: geniş bantlı kısa gürültü + avucun boğuk gövdesi. */
  private clap(gain: number, when: number) {
    const j = 1 + (Math.random() - 0.5) * 0.15;
    this.burst(when, 0.05, 0.32 * gain, 'bandpass', 1250 * j, 0.9, 0.25);
    this.burst(when + 0.004, 0.03, 0.18 * gain, 'highpass', 2600 * j, 0.7, 0.2);
    this.partial(420 * j, when, 0.04, 0.05 * gain, 0.1, 0.001);
  }

  /** İnce belli çay bardağına kaşık: kısa, tiz cam tınısı (uyumsuz kısmi sesler; nota değil). */
  private glass(gain: number, when: number, pitch = 1) {
    const j = pitch * (1 + (Math.random() - 0.5) * 0.04);
    this.partial(2630 * j, when, 0.32, gain, 0.35, 0.001);
    this.partial(4170 * j, when, 0.18, gain * 0.55, 0.35, 0.001);
    this.partial(6290 * j, when, 0.09, gain * 0.3, 0.3, 0.001);
    this.burst(when, 0.01, gain * 1.6, 'highpass', 5000, 0.8, 0.05);
  }
}

export type EmoteSound = 'a' | 'b';
/** K22: kullanıcı seçene kadar emote sesi adayı (dinletme: ses-adaylari/dinle.html). */
export const EMOTE_SOUND: EmoteSound = 'a';

export const sfx = new Sfx();

/** Uygulamada (Capacitor) yerel titreşim; tarayıcıda navigator.vibrate. native.ts kurar. */
let nativeHaptic: ((ms: number) => void) | null = null;
export function setNativeHaptic(fn: (ms: number) => void) {
  nativeHaptic = fn;
}

const TITRESIM_KEY = 'kut-titresim';
let titresim = ((): boolean => {
  try {
    return localStorage.getItem(TITRESIM_KEY) !== '0';
  } catch {
    return true;
  }
})();
export const titresimAcik = (): boolean => titresim;
export function setTitresim(on: boolean) {
  titresim = on;
  try {
    localStorage.setItem(TITRESIM_KEY, on ? '1' : '0');
  } catch {
    /* depolama yok */
  }
}
/** Cihaz titreşebiliyor mu; değilse (iPhone tarayıcısı, bilgisayar) ayarı gösterilmez. */
export const titresimVar = (): boolean => !!nativeHaptic || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0);

export function haptic(ms: number) {
  if (!titresim) return;
  try {
    if (nativeHaptic) nativeHaptic(ms);
    else navigator.vibrate?.(ms);
  } catch {
    /* desteklenmiyor */
  }
}
