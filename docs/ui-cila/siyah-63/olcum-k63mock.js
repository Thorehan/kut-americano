// §63 D1 sınama: aynı tohumla masa, üç parıltı türü, pipeline ölçümü (yalnız ölçüm; oyun koduna dokunmaz)
window.k63 = {
  run(n) { for (let i = 0; i < n; i++) __game.step(performance.now() + i * 16.7, 16.7); },
  start(seed) {
    __game.loop.sleep();
    const sc = __game.scene.getScenes(true)[0];
    sc.scene.start('table', { mode: 'solo', seed });
    this.run(320);
    return __game.scene.getScenes(true).map((s) => s.scene.key);
  },
  t() { return __game.scene.getScene('table'); },
  // ıstakadaki ilk dolu yuvalar: 0 seçili (sync ile kalkar), 1 işlek (mavi), 2 öğretici odağı (yeşil)
  glow3() {
    const t = this.t();
    const ids = t.slots.filter((x) => x !== null).slice(0, 15);
    const [a, b, c] = [ids[2], ids[5], ids[8]];
    t.selected.clear(); t.selected.add(a);
    const g = t.ctrl.game; const orig = g.isIslek.bind(g);
    g.isIslek = (tile) => tile.id === b || orig(tile);
    t.assist = true;
    const tut = t.tutorial;
    t.tutorial = { highlights: new Set([c]), meldHighlights: new Set(), update() {}, stageOnly() { return false; } };
    try { t.sync(); } catch (e) { t.tutorial = tut; throw e; }
    this.run(30);
    t.tutorial = tut; g.isIslek = orig;
    return { a, b, c, pipes: [a, b, c].map((id) => t.tiles.get(id).pipeline.name) };
  },
  // bütün taşların pipeline adları (FxPipeline sayısı = FX yolundan çizilen taş)
  pipes() {
    const out = {};
    for (const [, img] of this.t().tiles.sprites) out[img.pipeline.name] = (out[img.pipeline.name] || 0) + 1;
    return out;
  },
  // fotoğraftaki durum: taşları seç (parlar), seçimi kaldır, sonra pere indir → pere inen taşın pipeline'ı
  selectThenMeld() {
    const t = this.t(); const s = t.s;
    const ids = t.slots.filter((x) => x !== null).slice(0, 4);
    for (const id of ids.slice(1)) { t.selected.clear(); t.selected.add(id); t.sync(); this.run(4); }
    t.selected.clear(); t.sync(); this.run(4);
    // dört taşı yere bir per olarak koy (yalnız görüntü: kural denetimi yok)
    const me = s.players[0];
    const tiles = ids.map((id) => me.hand.find((x) => x.id === id));
    me.hand = me.hand.filter((x) => !ids.includes(x.id));
    s.melds.push({ id: 9901, owner: 0, kind: 'seri', tiles });
    me.opened = true;
    t.syncSlots(); t.sync(); this.run(60);
    return ids.map((id, i) => ({ i, sel: i > 0, pipe: t.tiles.get(id)?.pipeline.name }));
  },
};
'k63 hazır';
