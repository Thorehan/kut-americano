// K28: taş isteme zaman çizelgesi. Botlar durdurulur (vitrin), hamleler çekirdekten elle yapılır,
// sahnenin başlattığı her tween kaydedilir; kare kare görüntü için oyun saati elle ilerletilir.
(() => {
  const DT = 1000 / 60;
  const step = (ms) => { for (let t = 0; t < ms; t += DT) __game.step(performance.now(), DT); };
  const gercek = async (ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { await new Promise((r) => setTimeout(r, 8)); __game.step(performance.now(), DT); } };
  const sc = () => __game.scene.getScene('table');
  async function kur(senaryo) {
    await __denetim.git('masa-tekli');
    const t = sc(), c = t.ctrl, g = c.game, s = g.state;
    c.vitrin = true;
    await gercek(600);
    if (t.introParts.length) { t.introPhase = 'center'; t.slideRuleIntro(); }
    await gercek(5200); // kural kartı şeride insin
    if (c.timer) { clearTimeout(c.timer); c.timer = null; }
    // senaryo: 'ben' → 2 atar, 3 almaz, ben isterim, sıradaki 3 çeker · 'bot' → 3 atar, ben almam, 1 ister, ben çekerim
    const from = senaryo === 'ben' ? 2 : 3;
    const next = (from + 1) % 4;
    const tile = s.players[from].hand.pop();
    s.players[from].discards.push(tile);
    s.pendingDiscard = { tile, from, declined: null };
    s.current = next;
    s.phase = 'draw';
    t.sync(); await gercek(500);
    // sıradaki ortadan çeker → istek sorusu
    const ev1 = g.act(next, { type: 'drawDeck' });
    c.emit(ev1.events); await gercek(700);
    return { tile: tile.id, from, next, phase: s.phase, queue: s.claim?.queue };
  }
  /** İsteği yap, sonra kare kare oynat; tween kaydı + seçilen anlarda görüntü. */
  async function oynat(senaryo, kareler = [], ad = '', yavas = 0.2) {
    const t = sc(), c = t.ctrl, g = c.game, s = g.state;
    const ts0 = t.tweens.timeScale;
    t.tweens.timeScale = ts0 * yavas; // kare almak yavaş: oyun saati yavaşlatılır, sıra ve oranlar aynı
    const log = [];
    const orig = t.tweens.add.bind(t.tweens);
    let now = 0;
    t.tweens.add = (cfg) => {
      const tg = Array.isArray(cfg.targets) ? cfg.targets[0] : cfg.targets;
      if (tg && tg.type === 'Image' && (cfg.x !== undefined || cfg.y !== undefined || cfg.scaleY !== undefined))
        log.push({ at: now, delay: cfg.delay ?? 0, dur: cfg.duration ?? 0, tex: tg.texture.key, id: tg.getData?.('id'), fromX: Math.round(tg.x), fromY: Math.round(tg.y), toX: Math.round(cfg.x ?? tg.x), toY: Math.round(cfg.y ?? tg.y) });
      return orig(cfg);
    };
    const handBefore = new Set(s.players[0].hand.map((x) => x.id));
    if (senaryo === 'ben') {
      t.closeOverlay();
      const r = c.act({ type: 'claim', want: true });
      if (r) throw new Error(r);
    } else {
      // ben almam (pas) → 1 ister
      c.act({ type: 'claim', want: false });
      const ev = g.act(1, { type: 'claim', want: true });
      c.emit(ev.events);
    }
    // tween'ler gerçek saatle ilerler (Phaser TweenManager kendi deltasını ölçer): kareler gerçek zamana göre
    const t0 = performance.now();
    const shots = [];
    const imgs = [];
    for (const k of kareler) {
      while (performance.now() - t0 < k / (ts0 * yavas)) { await new Promise((r) => setTimeout(r, 4)); __game.step(performance.now(), DT); }
      now = k;
      if (ad) {
        const at = Math.round((performance.now() - t0) * ts0 * yavas); // oyun ms'si (normal kipte)
        const img = await new Promise((r) => { __game.renderer.snapshot((im) => r(im)); __game.step(performance.now(), DT); });
        imgs.push([k, at, img]);
        shots.push(at);
      } else __game.step(performance.now(), DT);
    }
    while (performance.now() - t0 < 1300 / (ts0 * yavas)) { await new Promise((r) => setTimeout(r, 8)); __game.step(performance.now(), DT); }
    for (const [k, at, img] of imgs) {
      const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; cv.getContext('2d').drawImage(img, 0, 0, 960, 540);
      await fetch(`http://127.0.0.1:5999/${ad}-${String(k).padStart(4, '0')}-${at}.jpg`, { method: 'POST', body: cv.toDataURL('image/jpeg', 0.85) });
    }
    t.tweens.add = orig;
    t.tweens.timeScale = ts0;
    const extra = s.players[0].hand.map((x) => x.id).filter((id) => !handBefore.has(id));
    return { log, extra, shots, ts0, az: !window.__denetim || undefined };
  }
  window.k28 = { kur, oynat, step };
})();
