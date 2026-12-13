// K9 ölçüm + görüntü: k9.run('once'|'sonra') → window._k9out
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tab = () => __game.scene.getScene('table');
  const W = (o) => { const b = o.getBounds(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const ink = (o) => { const b = o.getBounds(); const pad = o.height * 0.18; return { l: b.left, t: b.top + pad, r: b.right, b: b.bottom - pad }; };
  const gap = (A, B) => Math.round(Math.max(B.l - A.r, A.l - B.r, B.t - A.b, A.t - B.b) * 10) / 10;
  const fast = (t, k) => { t.tweens.timeScale = k; t.time.timeScale = k; };
  async function start(mode, seed) {
    const m = __game.scene.getScene('menu');
    if (m?.sys.isActive()) m.scene.start('table', { mode, seed });
    else tab().scene.restart({ mode, seed });
    let t;
    for (let i = 0; i < 80; i++) { t = tab(); if (t?.sys.isActive() && t.ctrl && t.seats?.length && t.ruleCard) break; await sleep(250); }
    fast(t, 10);
    const settled = () => !t.dealBusy && (t.s.phase === 'action' || t.s.phase === 'draw') && t.statusBox.visible && !/dağıt/.test(t.statusT.text) && t.ruleCard.scaleX === 1 && !t.tweens.isTweening(t.ruleCard);
    for (let i = 0; i < 240 && !settled(); i++) await sleep(250);
    await sleep(800);
    fast(t, 1);
    t.__settled = settled();
    return t;
  }
  function cards(t) {
    const out = {};
    t.seats.forEach((sv, i) => {
      if (!sv) return;
      const bt = sv.badgeT, bw = bt.width + 16, bx = sv.root.x + bt.x - bw / 2, by = sv.root.y + bt.y - 10;
      const badge = { l: bx - 1.5, t: by - 1.5, r: bx + bw + 1.5, b: by + 21.5 };
      const card = { l: sv.root.x - sv.w / 2, t: sv.root.y - sv.h / 2, r: sv.root.x + sv.w / 2, b: sv.root.y + sv.h / 2 };
      const strip = W(sv.strip), count = ink(sv.countT), score = ink(sv.scoreT), name = ink(sv.nameT);
      const b0 = W(sv.backs[0]), b2 = W(sv.backs[2]); const backs = { l: b0.l, t: b0.t, r: b2.r, b: b0.b };
      const ins = (A) => Math.round(Math.min(A.l - card.l, card.r - A.r, A.t - card.t, card.b - A.b) * 10) / 10;
      out[i] = { rack_count: gap(strip, count), rack_badge: gap(strip, badge), rack_score: gap(strip, score), backs_name: gap(backs, name), badge_score: gap(badge, score), score_in_card: ins(score), backs_in_card: ins(backs), score: `${sv.scoreT.text} ${sv.scoreT.style.fontSize}` };
    });
    return out;
  }
  async function run(tag, reuse = false) {
    const out = {};
    try {
      // 1) koltuk kartları: eşli, 4 basamaklı puan, 32 karakterli ad
      let t = reuse ? tab() : await start('team', 44);
      if (reuse) { t.children.list.filter((o) => o.depth >= 3800 && o.depth < 3900).forEach((o) => o.destroy()); t.statusBox.setAlpha(1); t.__settled = 'reuse'; }
      t.s.players[2].name = 'W'.repeat(32);
      t.seats.forEach((sv, i) => { if (sv) { sv.last = ''; sv.update(t.s.players[i], false, t.s.mode, '', 1234); } });
      await sleep(300);
      out.settled = t.__settled;
      out.cards = cards(t);
      await k4.shot(`k9-${tag}-kartlar`);
      // 2) kural kartı: 15 kuralın açıklaması ↔ fazlalık
      const { CONTRACTS } = await import(location.origin + '/@id/@kut/core');
      const lab = t.ruleCard.list.find((o) => o.type === 'Text' && o.text === 'fazlalık');
      let minGap = 1e9;
      const d = t.ruleDesc, prev = d.text;
      for (const c of CONTRACTS) { d.setText(c.description); const A = ink(d), B = ink(lab), E = W(t.ruleExtra); minGap = Math.min(minGap, gap(A, B), gap(A, E)); }
      d.setText(prev);
      out.rule = { descToFazlalik: Math.round(minGap * 10) / 10, wrap: d.style.wordWrapWidth };
      // 3) rakip balonu ↔ üst rakibin perleri: üst rakibe iki per koy, balon göster
      const g = t.ctrl.game, s = t.s;
      const hand = s.players[2].hand;
      const mk = (tiles) => ({ id: 9000 + s.melds.length, owner: 2, kind: 'seri', tiles });
      if (!s.melds.some((m) => m.owner === 2)) s.melds.push(mk(hand.slice(0, 4)), mk(hand.slice(4, 8)), mk(hand.slice(8, 11)));
      s.players[2].opened = true;
      t.sync();
      await sleep(300); for (const tw of t.tweens.getTweens()) { try { tw.seek(3000); } catch (e) {} } await sleep(300);
      out.meldHits = t.meldHits.length;
      t.bubble(2, 'KURALI AÇTI!', 0xffc845, true, 17);
      await sleep(50);
      { const c = t.seatBubbles[2].c; if (c) { t.tweens.killTweensOf(c); c.setAlpha(1).setScale(1); } t.time.paused = true; }
      const bub = t.seatBubbles[2].c; const bt = bub?.list.find((o) => o.type === 'Text'); const tb = bt ? W(bt) : null; const BB = tb ? { l: tb.l - 15, r: tb.r + 15, t: bub.y - 16, b: bub.y + 16 + 3 } : null;
      out.bubble = BB ? { x: Math.round(bub.x), y: Math.round(bub.y), minGapToMelds: Math.round(Math.min(...t.meldHits.map((m) => gap(BB, { l: m.rect.x, t: m.rect.y, r: m.rect.right, b: m.rect.bottom })))) } : null;
      await k4.shot(`k9-${tag}-balon`);
      t.time.paused = false;
      // 4) okey kutlaması alt yazısı ↔ ipucu şeridi
      t.seatBubbles[2].c?.destroy();
      t.statusBox.setVisible(true).setAlpha(1);
      t.okeyCelebration(0, false, 2);
      await sleep(300);
      // gizli bölmede kare yok: kutlamanın tween'leri bitiş hâline atlanır (sonsuz dönenler durur)
      for (const tw of t.tweens.getTweens()) { try { tw.seek(2400); } catch (e) {} }
      await sleep(300);
      t.tweens.pauseAll(); t.time.paused = true; fast(t, 1);
      out.celebration = { statusAlpha: t.statusBox.alpha, statusVisible: t.statusBox.visible };
      await k4.shot(`k9-${tag}-kutlama`);
      t.tweens.resumeAll(); t.time.paused = false;
    } catch (e) { out.err = String(e.stack || e).slice(0, 400); }
    window._k9out = out;
  }
  window.k9 = { run };
})();
