// §74 "Biten el" TEK PENCERE MAKETİ — yalnız görüntü için; oyunun koduna girmez.
// Yerel istemcide (vite) yüklenir; gerçek motor: el durumu kurulur, Game.finishRound çağrılır, el sonu tablosu
// oyunun kendi showRoundResult'u ile çizilir. Bitirenin satırındaki "Biten el" hücresi (§74 A, onaylı) ve
// tek pencere bu betikle üstüne çizilir.
(() => {
  const url = (re) => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => re.test(n)).pop();
  const k = (window.k74k = {});
  let T, TX, L, IC, CORE, RA, TM;
  const tick = (ms) => { let t = performance.now(); for (let i = 0; i < ms / 16.7; i++) { t += 16.7; __game.step(t, 16.7); } };
  k.tick = tick;
  const sc = () => __game.scene.getScene('table');

  k.load = async () => {
    T = await import(url(/:\d+\/src\/ui\/text\.ts/));
    TX = await import(url(/:\d+\/src\/textures\.ts/));
    L = await import(url(/:\d+\/src\/layout\.ts/));
    IC = await import(url(/:\d+\/src\/ui\/icons\.ts/));
    RA = await import(url(/:\d+\/src\/ui\/rackArt\.ts/));
    TM = await import(url(/:\d+\/src\/ui\/team\.ts/));
    CORE = await import(url(/packages\/core\/src\/index\.ts/) || url(/@kut_core|kut\/core/));
    return 'ok';
  };

  k.start = async (team = false) => {
    const m = __game.scene.getScene('menu');
    if (m?.scene.isActive()) {
      m.children.list.filter((o) => o.depth >= 900).forEach((o) => o.destroy());
      m.scene.start('table', { mode: team ? 'team' : 'solo', seed: 74 });
    } else sc().scene.restart({ mode: team ? 'team' : 'solo', seed: 74 });
    for (let i = 0; i < 60 && !(sc()?.ctrl && sc().scene.isActive()); i++) tick(100);
    sc().ctrl.hold(1e9);
    tick(3500);
    sc().ctrl.hold(1e9);
    const st = sc().ctrl.game.state;
    // bütün taşlar bir kez alınır: her örnek el aynı 106 taştan kurulur
    k.pool = [...st.deck, ...st.players.flatMap((p) => p.hand), ...st.melds.flatMap((m) => m.tiles), ...st.finishTiles, ...st.players.flatMap((p) => p.discards), ...(st.extraTile ? [st.extraTile] : [])];
    return 'ok';
  };

  const COL = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
  const BASE_M = [[2, 'kut', 'r9 y9 b9 k9'], [2, 'seri', 'r3 r4 r5'], [1, 'kut', 'r6 y6 k6'], [1, 'seri', 'b7 b8 b9 b10 b11'], [2, 'seri', 'k10 k11 k12'], [3, 'kut', 'y12 b12 k12'], [3, 'seri', 'y4 y5 y6']];
  const BASE_H = { 0: 'r1 y3 k5 b11 r12 y8', 1: 'k2 r13 y10 b4 k7', 3: 'r8 y11 b1 k3 b5 r10 y2 k13' };
  const BASE_D = { 0: 'k1 y13 r2', 1: 'b3 r11', 2: 'y1 b13 k8', 3: 'r7 k4' };
  // Örnek eller (uydurma). melds: [sahip, tür, taşlar]; hands: elde kalan; disc: atılanlar (sonuncusu üstte); fin: ortaya vurulan.
  const CASES = {
    normal: { contract: 5, winner: 2, ft: 'normal', fin: 'b2', melds: BASE_M, hands: BASE_H, disc: BASE_D },
    okey: { contract: 5, winner: 2, ft: 'okey', fin: 'J', melds: BASE_M, hands: BASE_H, disc: BASE_D },
    ciftOkey: { contract: 5, winner: 2, ft: 'ciftOkey', fin: 'J J', melds: BASE_M.slice(0, 6), hands: BASE_H, disc: BASE_D },
    elden: {
      contract: 13, winner: 2, ft: 'normal', fin: 'y13',
      melds: [[2, 'kut', 'r7 y7 b7'], [2, 'seri', 'k1 k2 k3 k4'], [2, 'seri', 'b10 b11 b12'], [2, 'kut', 'r2 y2 b2']],
      hands: { 0: 'r1 y3 k5 b4 r12 y8 k9 b6 r10 y11 k12 b13 r4 y5', 1: 'k6 r13 y10 b3 k7 r8 y9 b1 k11 r5 y12 b8 k13 y6', 3: 'r9 y4 b5 k10 r11 y1 b9 k8 r6 y13 b7 k2 r3 y7' },
      disc: { 0: 'k1', 1: 'r12', 2: 'b1 r3', 3: 'y10' },
    },
    deste: {
      contract: 5, winner: null, ft: null, fin: '',
      melds: [[2, 'kut', 'r9 y9 b9 k9'], [2, 'seri', 'r3 r4 r5'], [1, 'kut', 'r6 y6 k6'], [1, 'seri', 'b7 b8 b9 b10 b11'], [3, 'seri', 'y4 y5 y6']],
      hands: { 0: 'r1 y3 k5 b11 r12 y8', 1: 'k2 r13 y10 b4 k7', 2: 'b2 k12 y12', 3: 'r8 y11 b1 k3 b5 r10 y2 k13' },
      disc: { 0: 'k1 y13 r2 b6 k10', 1: 'b3 r11 y7 k11', 2: 'y1 b13 k8 r7', 3: 'k4 b12 r13' },
    },
    cift: {
      contract: 14, winner: 2, ft: 'okey', fin: 'J',
      melds: [[2, 'cift', 'r5 r5'], [2, 'cift', 'k8 k8'], [2, 'cift', 'y2 y2'], [2, 'cift', 'b13 b13'], [2, 'cift', 'r10 r10'], [2, 'seri', 'y6 y7 y8'], [1, 'cift', 'b4 b4'], [1, 'cift', 'k11 k11'], [1, 'cift', 'y12 y12'], [1, 'cift', 'r1 r1'], [1, 'cift', 'b9 b9'], [3, 'cift', 'k3 k3'], [3, 'cift', 'y9 y9'], [3, 'cift', 'r7 r7'], [3, 'cift', 'b6 b6'], [3, 'cift', 'k12 k12']],
      hands: { 0: 'r2 y3 k5 b11 r12', 1: 'k2 r13 y10 k7', 3: 'r8 y11 b1 b5 r11 y1' },
      disc: { 0: 'k1 y4', 1: 'b2', 2: 'r6 k9', 3: 'y13' },
    },
  };
  k.CASES = CASES;

  k.round = async (name) => {
    const cfg = CASES[name];
    const s = sc(), g = s.ctrl.game, st = g.state;
    s.ctrl.hold(1e9);
    st.contractOrder[st.roundIndex] = cfg.contract;
    const pool = [...k.pool];
    const used = new Set();
    const take = (t) => {
      const i = pool.findIndex((x) => !used.has(x.id) && (t === 'J' ? x.joker : !x.joker && x.color === COL[t[0]] && x.value === Number(t.slice(1))));
      if (i < 0) throw new Error('taş yok: ' + t);
      used.add(pool[i].id);
      return pool[i];
    };
    const many = (str) => (str ? str.split(' ').map(take) : []);
    const as = { kut: CORE.asKut, seri: CORE.asSeri, cift: CORE.asCift };
    let id = 7400;
    st.melds = cfg.melds.map(([owner, kind, tiles]) => ({ ...as[kind](many(tiles)), id: id++, owner }));
    st.finishTiles = many(cfg.fin);
    st.players.forEach((p, i) => {
      p.hand = i === cfg.winner ? [] : many(cfg.hands[i] || '');
      p.opened = cfg.contract !== 13 && st.melds.some((m) => m.owner === i);
    });
    st.players.forEach((p, i) => (p.discards = many(cfg.disc[i] || '')));
    st.deck = pool.filter((x) => !used.has(x.id)).slice(0, name === 'elden' ? 48 : name === 'deste' ? 0 : 21);
    st.extraPenalties = [0, 0, 0, 0];
    st.phase = 'action';
    st.current = cfg.winner ?? 0;
    g.finishRound(cfg.winner, cfg.ft);
    s.closeOverlay();
    k.cfg = cfg;
    s.roundShown = st.history.length;
    s.showRoundResult();
    tick(2500);
    return st.history.at(-1);
  };


  const walk = (o, out = []) => { if (o.list) o.list.forEach((c) => walk(c, out)); else out.push(o); return out; };
  k.open = () => { const s = sc(); s.openFinishView(); tick(400); return !!s.finishView; };
  k.close = () => { sc().finishView?.destroy(); sc().finishView = null; };
  /** ≥4 px aralık (bitişik taşlar: aynı perin/şeridin taşları sayılmaz), kesilen yazı, 13 px altı, kutu taşması. */
  k.measure = (root, min = 4) => {
    root = root || sc().finishView;
    const all = walk(root).filter((o) => (o.type === 'Text' || o.type === 'Image') && o.visible && o.alpha > 0.05 && !(o.type === 'Image' && (o.displayWidth >= 300 || /^rack/.test(o.texture.key))));
    const B = all.map((o) => ({ o, b: o.getBounds(), tile: o.type === 'Image' && /^tile-/.test(o.texture.key) }));
    const bad = [];
    for (let i = 0; i < B.length; i++)
      for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j];
        const gx = Math.max(a.b.left - b.b.right, b.b.left - a.b.right);
        const gy = Math.max(a.b.top - b.b.bottom, b.b.top - a.b.bottom);
        if (a.tile && b.tile && Math.abs(a.b.centerY - b.b.centerY) < 1 && gx >= 1.5 && gx < 4) continue; // aynı grup (2 px)
        if (gx < min && gy < min) bad.push(`${a.o.text ?? a.o.texture.key} × ${b.o.text ?? b.o.texture.key} (${Math.max(gx, gy).toFixed(1)})`);
      }
    const texts = B.filter((x) => x.o.type === 'Text');
    const small = texts.filter((x) => parseFloat(x.o.style.fontSize) < 13).map((x) => x.o.text);
    const ell = texts.filter((x) => /…$/.test(x.o.text)).map((x) => x.o.text);
    // taşlar ıstaka içinde (sağa ≥4 px)
    const racks = walk(root).filter((o) => o.type === 'Image' && /^rack/.test(o.texture.key)).map((o) => o.getBounds());
    const over = [];
    B.filter((x) => x.tile).forEach((x) => {
      const q = racks.find((r) => x.b.centerX > r.left && x.b.centerX < r.right && x.b.centerY > r.top && x.b.centerY < r.bottom);
      if (q && (x.b.right > q.right - 4 || x.b.left < q.left + 4)) over.push(x.o.texture.key + ' ' + (q.right - x.b.right).toFixed(1));
    });
    // panel dışına taşan
    const pb = walk(root).find((o) => o.type === 'Zone')?.getBounds();
    const out = pb ? B.filter((x) => x.b.left < pb.left || x.b.right > pb.right || x.b.bottom > pb.bottom).map((x) => x.o.text ?? x.o.texture.key) : [];
    const minFont = Math.min(...texts.map((x) => parseFloat(x.o.style.fontSize)));
    return { n: B.length, bad, small, ell, over, out, minFont };
  };
  k.shot = async (name, w = 1280) => {
    const img = await new Promise((r) => { __game.renderer.snapshot((im) => r(im)); tick(40); });
    const h = Math.round((w * 720) / 1280);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
    return (await fetch('http://127.0.0.1:5999/' + name, { method: 'POST', body: cv.toDataURL('image/jpeg', 0.9) })).text();
  };
})();
