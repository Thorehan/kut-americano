// §80 N13 MAKETİ — yalnız görüntü için; oyunun koduna girmez. k4.js yüklü olmalı.
(() => {
  const K = (window.k13 = {});
  const COLS = 15;
  const COL = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
  let nid = 70000;
  /** spec: 30 hücrelik dizi; '.' boş, 'r5' taş. sel: seçilecek hücre sıraları. */
  K.set = (spec, sel) => {
    const t = k4.sc(); const s = t.ctrl.game.state;
    const cells = spec.trim().split(/\s+/);
    const hand = []; const slots = new Array(45).fill(null);
    cells.forEach((c, i) => { if (c === '.') return; const tile = { id: nid++, color: COL[c[0]], value: +c.slice(1), joker: false }; hand.push(tile); slots[i] = tile.id; });
    s.players[0].hand = hand; s.current = 0; s.phase = 'action';
    t.slots = slots; t.selected.clear(); sel.forEach((i) => t.selected.add(slots[i]));
    t.sync(); k4.tick(900);
    return sel.map((i) => slots[i]);
  };
  // A: blok bırakılan yere girer; o sıradaki taşlar en az kayarak yer açar; sığmayan uç taş öbür sıraya.
  const placeA = (slots, ids, start) => {
    const set = new Set(ids); slots = slots.map((x) => (x !== null && set.has(x) ? null : x));
    const row = Math.floor(start / COLS), r0 = row * COLS, k = ids.length;
    let s0 = Math.min(Math.max(start - r0, 0), COLS - k);
    const cur = []; for (let c = 0; c < COLS; c++) if (slots[r0 + c] !== null) cur.push({ id: slots[r0 + c], c });
    let L = cur.filter((x) => x.c < s0), R = cur.filter((x) => x.c >= s0);
    const over = [];
    while (L.length + R.length + k > COLS) over.push((R.length ? R.pop() : L.shift()).id);
    s0 = Math.min(Math.max(s0, L.length), COLS - k - R.length);
    for (let c = 0; c < COLS; c++) slots[r0 + c] = null;
    let next = s0; for (let i = L.length - 1; i >= 0; i--) { const p = Math.min(L[i].c, next - 1); slots[r0 + p] = L[i].id; next = p; }
    ids.forEach((id, i) => (slots[r0 + s0 + i] = id));
    let prev = s0 + k - 1; for (const x of R) { const p = Math.max(x.c, prev + 1); slots[r0 + p] = x.id; prev = p; }
    // sığmayan taş: öbür sırada aynı sütuna en yakın boşluk
    for (const id of over) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < 30; i++) if (slots[i] === null && Math.floor(i / COLS) !== row) { const d = Math.abs((i % COLS) - (COLS - 1)); if (d < bd) { bd = d; best = i; } }
      slots[best >= 0 ? best : slots.indexOf(null)] = id;
    }
    return slots;
  };
  // B: blok, bırakılan yere en yakın ve sığdığı boşluğa gider; başka taş kıpırdamaz. Sığmazsa A.
  const placeB = (slots0, ids, start) => {
    const set = new Set(ids); const slots = slots0.map((x) => (x !== null && set.has(x) ? null : x));
    const row = Math.floor(start / COLS), r0 = row * COLS, k = ids.length, want = Math.min(Math.max(start - r0, 0), COLS - k);
    let best = -1;
    for (let p = 0; p + k <= COLS; p++) {
      let ok = true; for (let i = 0; i < k; i++) if (slots[r0 + p + i] !== null) ok = false;
      if (ok && (best < 0 || Math.abs(p - want) < Math.abs(best - want))) best = p;
    }
    if (best < 0) return placeA(slots0, ids, start);
    ids.forEach((id, i) => (slots[r0 + best + i] = id));
    return slots;
  };
  K.drop = (ids, slot, how) => {
    const t = k4.sc();
    if (how === 'now') t.placeBlock(ids, slot, 0);
    else t.slots = (how === 'A' ? placeA : placeB)(t.slots.slice(), ids, slot);
    t.sync(); k4.tick(900);
    return t.slots.slice(0, 30).map((id) => { const x = id === null ? null : t.ctrl.game.state.players[0].hand.find((h) => h.id === id); return x ? x.color[0] + x.value + (t.selected.has(id) ? '*' : '') : '.'; }).join(' ');
  };
  /** Bırakma yerini gösteren ok (görüntü için). */
  K.mark = (slot, label) => {
    const t = k4.sc();
    (K.marks ||= []).forEach((o) => o.destroy()); K.marks = [];
    const x = 24 + 30 + (slot % COLS) * 60, y = [544, 632][Math.floor(slot / COLS)] - 52;
    const g = t.add.graphics().setDepth(5000);
    g.fillStyle(0xffc94a, 1).fillTriangle(x - 10, y - 14, x + 10, y - 14, x, y);
    const tx = t.add.text(x, y - 18, label, { fontFamily: 'Nunito', fontSize: '15px', fontStyle: '900', color: '#ffd98a', stroke: '#0b2a2c', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(5000);
    K.marks.push(g, tx); k4.tick(50);
  };
})();
