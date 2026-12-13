// K4 doğrulama yardımcıları (yalnız yerel istemcide, kod tabanına girmez)
(() => {
  const url = (re) => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => re.test(n)).pop();
  const tick = (ms) => { let t = performance.now(); for (let i = 0; i < ms / 16.7; i++) { t += 16.7; __game.step(t, 16.7); } };
  const sc = () => __game.scene.getScene('table');
  const K = (window.k4 = { tick, sc });
  let CORE;
  const COL = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
  let nid = 60000;
  const mk = (spec) => spec.trim().split(/\s+/).map((x) => (x === 'J' ? { id: nid++, color: null, value: 0, joker: true } : { id: nid++, color: COL[x[0]], value: +x.slice(1), joker: false }));
  K.load = async () => { CORE = await import(url(/packages\/core\/src\/index\.ts/) || url(/@kut_core|kut\/core/)); return !!CORE; };
  K.start = () => {
    const m = __game.scene.getScene('menu');
    if (m?.scene.isActive()) { m.children.list.filter((o) => o.depth >= 900).forEach((o) => o.destroy()); m.scene.start('table', { mode: 'solo', seed: 44 }); }
    else sc().scene.restart({ mode: 'solo', seed: 44 });
    for (let i = 0; i < 60 && !(sc()?.ctrl && sc().scene.isActive()); i++) tick(100);
    sc().ctrl.hold(1e9); tick(3500); sc().ctrl.hold(1e9);
    return 'ok';
  };
  /** hand: "r4 J y9", melds: [[sahip, 'seri'|'kut', 'r1 r2 r3']] */
  K.setup = (hand, melds) => {
    const t = sc(); const s = t.ctrl.game.state;
    s.current = 0; s.phase = 'action'; s.pendingDiscard = null; s.sideTaken = null; s.claim = null;
    s.players.forEach((p) => { p.opened = true; p.openedThisTurn = false; });
    s.players[0].hand = mk(hand);
    s.melds = melds.map(([owner, kind, spec], i) => ({ ...(kind === 'seri' ? CORE.asSeri(mk(spec)) : CORE.asKut(mk(spec))), id: 800 + i, owner }));
    s.laidThisTurn = []; s.addsThisTurn = {};
    t.slots = s.players[0].hand.map((x) => x.id).concat(Array(40).fill(null)).slice(0, t.slots?.length || 48);
    t.selected?.clear(); t.sync(); tick(800);
    return s.players[0].hand.map((x) => `${x.id}:${x.joker ? 'J' : x.color[0] + x.value}`).join(' ');
  };
  K.state = () => { const s = sc().ctrl.game.state; return { hand: s.players[0].hand.map((x) => (x.joker ? 'J' : x.color[0] + x.value)).join(' '), melds: s.melds.map((m) => m.tiles.map((x) => (x.joker ? 'J' : x.color[0] + x.value)).join('-')), ex: s.extraPenalties.join(','), btn: sc().buttons.scores.label?.text ?? sc().buttons.scores.text?.text, notice: K.notice() }; };
  K.notice = () => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible && /okey|ceza|atamaz|atılamaz/i.test(o.text)) out.push(o.text); (o.list || []).forEach(walk); }; sc().children.list.forEach(walk); return out; };
  K.seatTexts = () => { const out = []; const walk = (o) => { if (o.type === 'Text' && /puan$/.test(o.text)) out.push(o.text); (o.list || []).forEach(walk); }; sc().children.list.forEach(walk); return out; };
  K.shot = async (name) => {
    const u = await new Promise((r) => { __game.renderer.snapshot((img) => r(img.src), 'image/png'); tick(40); });
    return (await fetch('http://127.0.0.1:5999/' + name, { method: 'POST', body: u })).text();
  };
  const walkAll = (o, out = []) => { out.push(o); (o.list || []).forEach((c) => walkAll(c, out)); return out; };
  /** Pencere içinde yazılar arası en az min px; 13 px altı yazı. */
  K.gaps = (root, min = 4) => {
    const all = walkAll(root).filter((o) => o.type === 'Text' && o.visible && o.alpha > 0.05 && o.text);
    const B = all.map((o) => ({ o, b: o.getBounds() }));
    const bad = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i].b, b = B[j].b;
      const gx = Math.max(a.left - b.right, b.left - a.right), gy = Math.max(a.top - b.bottom, b.top - a.bottom);
      if (gx < min && gy < min) bad.push(`${B[i].o.text} × ${B[j].o.text} (${Math.max(gx, gy).toFixed(1)})`);
    }
    return { n: B.length, bad, small: B.filter((x) => parseFloat(x.o.style.fontSize) < 13).map((x) => x.o.text) };
  };
})();
