import Phaser from 'phaser';

/**
 * Kodla çizilen beyaz ikon seti (emoji her cihazda farklı görünür, bunlar her yerde aynı).
 * Her ikon 96×96 tuvalde, hafif gölgeli beyaz glif olarak çizilir; anahtar: `ic-<ad>`.
 */

export type IconName =
  | 'play'
  | 'pause'
  | 'gear'
  | 'shop'
  | 'user'
  | 'trophy'
  | 'book'
  | 'globe'
  | 'cap'
  | 'video'
  | 'plus'
  | 'sound'
  | 'mute'
  | 'vibrate'
  | 'close'
  | 'back'
  | 'dice'
  | 'list'
  | 'menu'
  | 'team'
  | 'star'
  | 'bolt'
  | 'exit'
  | 'edit'
  | 'check'
  | 'lock'
  | 'gift'
  | 'personPlus'
  | 'home'
  | 'download'
  // rozetler (§26 G5: emoji yerine çizim)
  | 'teamStar'
  | 'stopwatch'
  | 'shield'
  | 'calendar'
  | 'stars'
  | 'target'
  | 'sparkle'
  | 'smile'
  | 'zoom'
  | 'crown'
  | 'eagle'
  | 'tea'
  | 'tokmak'
  | 'sorguc'
  | 'clipboard'
  | 'checkCircle'
  | 'globeStar'
  | 'pairs'
  | 'pairsOkey'
  | 'tileBolt'
  | 'tilesCheck'
  | 'tilesPair'
  | 'flame'
  | 'ticket'
  | 'fiveSet'
  // botlar
  | 'botRobot'
  | 'botCyclops'
  | 'botPad';

export const icon = (n: IconName) => `ic-${n}`;

const S = 96;

type Draw = (c: CanvasRenderingContext2D) => void;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function starPath(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner: number, n = 8) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

const ICONS: Record<IconName, Draw> = {
  // yeni rozetler: Seri Galip (alev), Ay Yolcusu (bilet), Set Sahibi (beş parça)
  flame: (c) => {
    c.beginPath();
    c.moveTo(50, 6);
    c.bezierCurveTo(56, 28, 82, 38, 80, 62);
    c.bezierCurveTo(78, 82, 62, 90, 48, 90);
    c.bezierCurveTo(30, 90, 16, 78, 16, 60);
    c.bezierCurveTo(16, 46, 26, 40, 30, 26);
    c.bezierCurveTo(36, 32, 39, 38, 40, 44);
    c.bezierCurveTo(48, 34, 52, 22, 50, 6);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.moveTo(50, 48);
    c.bezierCurveTo(54, 58, 64, 62, 62, 72);
    c.bezierCurveTo(61, 80, 54, 83, 48, 83);
    c.bezierCurveTo(40, 83, 34, 78, 34, 70);
    c.bezierCurveTo(34, 62, 46, 60, 50, 48);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';
  },
  // Davetçi: kişi ve artı
  personPlus: (c) => {
    c.beginPath();
    c.arc(38, 30, 18, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(8, 84);
    c.quadraticCurveTo(8, 54, 38, 54);
    c.quadraticCurveTo(54, 54, 62, 64);
    c.lineTo(62, 84);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(70, 66, 23, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    rr(c, 65, 48, 10, 36, 4);
    c.fill();
    rr(c, 52, 61, 36, 10, 4);
    c.fill();
  },
  ticket: (c) => {
    c.save();
    c.translate(48, 48);
    c.rotate(-0.28);
    rr(c, -40, -24, 80, 48, 8);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (const x of [-40, 40]) {
      c.beginPath();
      c.arc(x, 0, 9, 0, Math.PI * 2);
      c.fill();
    }
    for (const y of [-18, -6, 6, 18]) c.fillRect(14, y - 3, 4, 6);
    starPath(c, -9, 0, 14, 0.5, 5);
    c.fill();
    c.restore();
    c.globalCompositeOperation = 'source-over';
  },
  fiveSet: (c) => {
    for (const [x, y] of [
      [8, 12],
      [36, 12],
      [64, 12],
      [22, 52],
      [50, 52],
    ]) {
      rr(c, x, y, 24, 34, 5);
      c.fill();
    }
  },
  pause: (c) => {
    rr(c, 22, 16, 20, 64, 6);
    c.fill();
    rr(c, 54, 16, 20, 64, 6);
    c.fill();
  },
  play: (c) => {
    c.beginPath();
    c.moveTo(32, 20);
    c.quadraticCurveTo(28, 18, 28, 24);
    c.lineTo(28, 72);
    c.quadraticCurveTo(28, 78, 33, 75);
    c.lineTo(74, 51);
    c.quadraticCurveTo(78, 48, 74, 45);
    c.closePath();
    c.fill();
  },
  gear: (c) => {
    c.save();
    c.translate(48, 48);
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      rr(c, -8, -38, 16, 18, 4);
      c.fill();
    }
    c.restore();
    c.beginPath();
    c.arc(48, 48, 27, 0, Math.PI * 2);
    c.arc(48, 48, 11, 0, Math.PI * 2, true);
    c.fill('evenodd');
  },
  shop: (c) => {
    // alışveriş çantası
    c.lineWidth = 7;
    c.beginPath();
    c.arc(48, 34, 14, Math.PI, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(20, 34);
    c.lineTo(76, 34);
    c.lineTo(80, 80);
    c.quadraticCurveTo(80, 84, 76, 84);
    c.lineTo(20, 84);
    c.quadraticCurveTo(16, 84, 16, 80);
    c.closePath();
    c.fill();
  },
  user: (c) => {
    c.beginPath();
    c.arc(48, 32, 17, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(16, 84);
    c.quadraticCurveTo(16, 54, 48, 54);
    c.quadraticCurveTo(80, 54, 80, 84);
    c.closePath();
    c.fill();
  },
  team: (c) => {
    c.globalAlpha = 0.75;
    c.beginPath();
    c.arc(64, 30, 13, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(44, 74);
    c.quadraticCurveTo(46, 50, 64, 50);
    c.quadraticCurveTo(86, 50, 88, 74);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(36, 36, 15, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(8, 84);
    c.quadraticCurveTo(8, 56, 36, 56);
    c.quadraticCurveTo(64, 56, 64, 84);
    c.closePath();
    c.fill();
  },
  trophy: (c) => {
    c.beginPath();
    c.moveTo(28, 14);
    c.lineTo(68, 14);
    c.lineTo(66, 40);
    c.quadraticCurveTo(62, 58, 48, 60);
    c.quadraticCurveTo(34, 58, 30, 40);
    c.closePath();
    c.fill();
    c.lineWidth = 6;
    c.beginPath();
    c.arc(26, 30, 10, Math.PI * 0.5, Math.PI * 1.5);
    c.stroke();
    c.beginPath();
    c.arc(70, 30, 10, -Math.PI * 0.5, Math.PI * 0.5);
    c.stroke();
    c.fillRect(43, 58, 10, 14);
    rr(c, 28, 72, 40, 12, 4);
    c.fill();
  },
  book: (c) => {
    c.beginPath();
    c.moveTo(48, 26);
    c.quadraticCurveTo(32, 16, 12, 20);
    c.lineTo(12, 76);
    c.quadraticCurveTo(32, 72, 46, 82);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(50, 26);
    c.quadraticCurveTo(64, 16, 84, 20);
    c.lineTo(84, 76);
    c.quadraticCurveTo(64, 72, 50, 82);
    c.closePath();
    c.fill();
  },
  globe: (c) => {
    c.lineWidth = 6;
    c.beginPath();
    c.arc(48, 48, 32, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.ellipse(48, 48, 14, 32, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(16, 48);
    c.lineTo(80, 48);
    c.moveTo(22, 32);
    c.lineTo(74, 32);
    c.moveTo(22, 64);
    c.lineTo(74, 64);
    c.stroke();
  },
  cap: (c) => {
    c.beginPath();
    c.moveTo(48, 18);
    c.lineTo(90, 38);
    c.lineTo(48, 58);
    c.lineTo(6, 38);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(24, 48);
    c.lineTo(24, 66);
    c.quadraticCurveTo(48, 82, 72, 66);
    c.lineTo(72, 48);
    c.lineTo(48, 60);
    c.closePath();
    c.fill();
    c.fillRect(80, 40, 5, 26);
    c.beginPath();
    c.arc(82.5, 70, 5, 0, Math.PI * 2);
    c.fill();
  },
  video: (c) => {
    rr(c, 8, 24, 58, 48, 10);
    c.fill();
    c.beginPath();
    c.moveTo(70, 42);
    c.lineTo(90, 28);
    c.lineTo(90, 68);
    c.lineTo(70, 54);
    c.closePath();
    c.fill();
  },
  plus: (c) => {
    rr(c, 40, 14, 16, 68, 6);
    c.fill();
    rr(c, 14, 40, 68, 16, 6);
    c.fill();
  },
  sound: (c) => {
    c.beginPath();
    c.moveTo(12, 36);
    c.lineTo(28, 36);
    c.lineTo(48, 18);
    c.lineTo(48, 78);
    c.lineTo(28, 60);
    c.lineTo(12, 60);
    c.closePath();
    c.fill();
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(52, 48, 14, -0.9, 0.9);
    c.stroke();
    c.beginPath();
    c.arc(52, 48, 28, -0.9, 0.9);
    c.stroke();
  },
  mute: (c) => {
    ICONS.sound(c);
    c.clearRect(56, 14, 40, 70);
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(60, 34);
    c.lineTo(84, 62);
    c.moveTo(84, 34);
    c.lineTo(60, 62);
    c.stroke();
  },
  // telefon ve iki yanında titreşim çizgileri
  vibrate: (c) => {
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    rr(c, 33, 16, 30, 64, 7);
    c.stroke();
    c.beginPath();
    for (const [x, u] of [[20, 14], [76, 14], [7, 7], [89, 7]]) {
      c.moveTo(x, 48 - u);
      c.lineTo(x, 48 + u);
    }
    c.stroke();
  },
  close: (c) => {
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(24, 24);
    c.lineTo(72, 72);
    c.moveTo(72, 24);
    c.lineTo(24, 72);
    c.stroke();
  },
  back: (c) => {
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(56, 18);
    c.lineTo(26, 48);
    c.lineTo(56, 78);
    c.moveTo(28, 48);
    c.lineTo(80, 48);
    c.stroke();
  },
  dice: (c) => {
    rr(c, 14, 14, 68, 68, 16);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (const [x, y] of [
      [32, 32],
      [64, 32],
      [48, 48],
      [32, 64],
      [64, 64],
    ]) {
      c.beginPath();
      c.arc(x, y, 7, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  },
  list: (c) => {
    // puan tablosu: üç sütunlu kürsü
    rr(c, 10, 46, 24, 38, 4);
    c.fill();
    rr(c, 36, 22, 24, 62, 4);
    c.fill();
    rr(c, 62, 58, 24, 26, 4);
    c.fill();
  },
  menu: (c) => {
    for (const y of [24, 44, 64]) {
      rr(c, 14, y, 68, 11, 5);
      c.fill();
    }
  },
  star: (c) => {
    starPath(c, 48, 48, 40, 0.62);
    c.fill();
  },
  bolt: (c) => {
    c.beginPath();
    c.moveTo(56, 8);
    c.lineTo(18, 54);
    c.lineTo(44, 54);
    c.lineTo(38, 88);
    c.lineTo(78, 40);
    c.lineTo(52, 40);
    c.closePath();
    c.fill();
  },
  edit: (c) => {
    // kalem
    c.save();
    c.translate(48, 48);
    c.rotate(Math.PI / 4);
    rr(c, -10, -40, 20, 58, 5);
    c.fill();
    c.beginPath();
    c.moveTo(-10, 22);
    c.lineTo(10, 22);
    c.lineTo(0, 40);
    c.closePath();
    c.fill();
    c.restore();
  },
  // K34 "Uygulamayı yükle": aşağı ok + tepsi
  download: (c) => {
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(48, 14);
    c.lineTo(48, 58);
    c.moveTo(28, 40);
    c.lineTo(48, 60);
    c.lineTo(68, 40);
    c.stroke();
    c.beginPath();
    c.moveTo(16, 64);
    c.lineTo(16, 80);
    c.lineTo(80, 80);
    c.lineTo(80, 64);
    c.stroke();
  },
  check: (c) => {
    c.lineWidth = 14;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(18, 50);
    c.lineTo(40, 72);
    c.lineTo(80, 26);
    c.stroke();
  },
  lock: (c) => {
    c.lineWidth = 10;
    c.beginPath();
    c.arc(48, 40, 18, Math.PI, 0);
    c.lineTo(66, 48);
    c.moveTo(30, 48);
    c.lineTo(30, 40);
    c.stroke();
    rr(c, 18, 44, 60, 42, 10);
    c.fill();
  },
  // ev: oda kurucusu (Türkçede "ev sahibi"; YAPIMCI tacıyla karışmasın, §64)
  home: (c) => {
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(48, 10);
    c.lineTo(90, 46);
    c.lineTo(80, 46);
    c.lineTo(80, 86);
    c.lineTo(16, 86);
    c.lineTo(16, 46);
    c.lineTo(6, 46);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    rr(c, 38, 56, 20, 30, 4);
    c.fill();
    c.globalCompositeOperation = 'source-over';
  },
  gift: (c) => {
    rr(c, 14, 40, 68, 44, 6);
    c.fill();
    rr(c, 10, 28, 76, 16, 5);
    c.fill();
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(36, 22, 12, 8, 0.4, 0, Math.PI * 2);
    c.ellipse(60, 22, 12, 8, -0.4, 0, Math.PI * 2);
    c.stroke();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(44, 28, 8, 56);
    c.globalCompositeOperation = 'source-over';
  },
  exit: (c) => {
    c.lineWidth = 8;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(46, 16);
    c.lineTo(16, 16);
    c.lineTo(16, 80);
    c.lineTo(46, 80);
    c.stroke();
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(36, 48);
    c.lineTo(82, 48);
    c.moveTo(66, 32);
    c.lineTo(82, 48);
    c.lineTo(66, 64);
    c.stroke();
  },

  // ---------------------------------------------------------------- rozetler (§26 G5)
  teamStar: (c) => {
    // takım (iki kişi) + köşede yıldız rozeti
    c.save();
    c.translate(-4, -4);
    ICONS.team(c);
    c.restore();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(74, 70, 24, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    starPath(c, 74, 70, 20, 0.5, 5);
    c.fill();
  },
  stopwatch: (c) => {
    c.lineWidth = 9;
    c.beginPath();
    c.arc(48, 56, 30, 0, Math.PI * 2);
    c.stroke();
    rr(c, 40, 8, 16, 10, 3);
    c.fill();
    c.fillRect(44, 16, 8, 10);
    c.save();
    c.translate(48, 56);
    c.rotate(Math.PI / 4);
    rr(c, -4, -42, 8, 10, 3);
    c.fill();
    c.restore();
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(48, 56);
    c.lineTo(62, 38);
    c.stroke();
    c.beginPath();
    c.arc(48, 56, 6, 0, Math.PI * 2);
    c.fill();
  },
  shield: (c) => {
    c.beginPath();
    c.moveTo(48, 8);
    c.lineTo(82, 20);
    c.lineTo(80, 48);
    c.quadraticCurveTo(76, 76, 48, 90);
    c.quadraticCurveTo(20, 76, 16, 48);
    c.lineTo(14, 20);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(32, 48);
    c.lineTo(44, 60);
    c.lineTo(66, 36);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  },
  calendar: (c) => {
    rr(c, 12, 20, 72, 66, 10);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(12, 36, 72, 5);
    // "7"
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(36, 52);
    c.lineTo(60, 52);
    c.lineTo(44, 76);
    c.stroke();
    // halkaların çevresi
    c.fillRect(24, 8, 16, 18);
    c.fillRect(56, 8, 16, 18);
    c.globalCompositeOperation = 'source-over';
    rr(c, 28, 8, 8, 20, 4);
    c.fill();
    rr(c, 60, 8, 8, 20, 4);
    c.fill();
  },
  stars: (c) => {
    starPath(c, 48, 36, 28, 0.5, 5);
    c.fill();
    starPath(c, 20, 68, 18, 0.5, 5);
    c.fill();
    starPath(c, 76, 68, 18, 0.5, 5);
    c.fill();
  },
  target: (c) => {
    c.lineWidth = 8;
    c.beginPath();
    c.arc(44, 52, 34, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(44, 52, 18, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(44, 52, 6, 0, Math.PI * 2);
    c.fill();
    // saplanan ok
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(46, 50);
    c.lineTo(84, 12);
    c.stroke();
    c.beginPath();
    c.moveTo(84, 12);
    c.lineTo(88, 2);
    c.lineTo(94, 8);
    c.closePath();
    c.moveTo(78, 10);
    c.lineTo(86, 4);
    c.lineTo(80, 22);
    c.lineTo(92, 16);
    c.stroke();
  },
  sparkle: (c) => {
    starPath(c, 42, 54, 38, 0.26, 4);
    c.fill();
    starPath(c, 78, 20, 15, 0.3, 4);
    c.fill();
    starPath(c, 80, 74, 9, 0.3, 4);
    c.fill();
  },
  // gülen yüz (ifadeler): dolu yüz, gözler ve ağız oyuk
  smile: (c) => {
    c.beginPath();
    c.arc(48, 48, 40, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(34, 39, 6, 0, Math.PI * 2);
    c.arc(62, 39, 6, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(48, 50, 20, 0.35, Math.PI - 0.35);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  },
  // büyüteç (yakından bakma)
  zoom: (c) => {
    c.lineWidth = 10;
    c.beginPath();
    c.arc(40, 40, 26, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(60, 60);
    c.lineTo(82, 82);
    c.stroke();
  },
  crown: (c) => {
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(12, 70);
    c.lineTo(14, 30);
    c.lineTo(32, 48);
    c.lineTo(48, 20);
    c.lineTo(64, 48);
    c.lineTo(82, 30);
    c.lineTo(84, 70);
    c.closePath();
    c.fill();
    for (const [x, y] of [
      [14, 26],
      [48, 16],
      [82, 26],
    ]) {
      c.beginPath();
      c.arc(x, y, 6, 0, Math.PI * 2);
      c.fill();
    }
    rr(c, 12, 74, 72, 12, 4);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (const x of [30, 48, 66]) {
      c.beginPath();
      c.arc(x, 62, 4.5, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  },
  eagle: (c) => {
    // yırtıcı kuş başı (yandan): kanca gaga, kaş, göz
    c.beginPath();
    c.moveTo(84, 90);
    c.quadraticCurveTo(90, 50, 76, 26);
    c.quadraticCurveTo(62, 8, 38, 14);
    c.quadraticCurveTo(22, 18, 12, 30);
    c.quadraticCurveTo(6, 40, 10, 52);
    c.quadraticCurveTo(14, 42, 24, 42);
    c.lineTo(36, 46);
    c.quadraticCurveTo(44, 62, 44, 90);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(46, 30, 5.5, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(34, 38);
    c.quadraticCurveTo(26, 36, 20, 34);
    c.stroke();
    // boyun tüyleri
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(56, 62);
    c.lineTo(64, 70);
    c.moveTo(62, 52);
    c.lineTo(72, 60);
    c.moveTo(58, 76);
    c.lineTo(66, 84);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  },
  // Ustabaşı masası: çapraz tokmak ve keski
  tokmak: (c) => {
    const parca = (aci: number, ciz: () => void) => {
      c.save();
      c.translate(48, 50);
      c.rotate(aci);
      ciz();
      c.restore();
    };
    parca(-Math.PI / 4, () => {
      rr(c, -5, -8, 10, 48, 4); // keski sapı
      c.fill();
      c.beginPath();
      c.moveTo(-9, -40);
      c.lineTo(9, -40);
      c.lineTo(6, -12);
      c.lineTo(-6, -12);
      c.closePath();
      c.fill();
    });
    parca(Math.PI / 4, () => {
      c.globalCompositeOperation = 'destination-out'; // sapların kesiştiği yerde ince ara
      rr(c, -9, -16, 18, 58, 5);
      c.fill();
      c.globalCompositeOperation = 'source-over';
      rr(c, -5, -14, 10, 56, 4);
      c.fill();
      rr(c, -23, -42, 46, 26, 6);
      c.fill();
    });
  },
  // Paşa masası: kavuk, sarığı ve önündeki sorguç
  sorguc: (c) => {
    c.beginPath(); // dilimli kavuk
    c.moveTo(22, 60);
    c.bezierCurveTo(12, 32, 30, 10, 48, 10);
    c.bezierCurveTo(66, 10, 84, 32, 74, 60);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 3.5;
    for (const x of [31, 65]) {
      c.beginPath();
      c.moveTo(48 + (x - 48) * 0.4, 12);
      c.quadraticCurveTo(x + (x - 48) * 0.3, 32, x, 58);
      c.stroke();
    }
    rr(c, 6, 53, 84, 34, 17);
    c.fill();
    c.beginPath(); // tüyün çevresindeki ince ara
    c.ellipse(48, 38, 13, 27, 0, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    rr(c, 9, 57, 78, 27, 13.5); // sarık
    c.fill();
    c.beginPath(); // tüy
    c.moveTo(48, 62);
    c.bezierCurveTo(34, 46, 38, 26, 50, 14);
    c.bezierCurveTo(60, 28, 62, 46, 48, 62);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(48, 69, 10, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.beginPath();
    c.arc(48, 69, 6.5, 0, Math.PI * 2);
    c.fill();
  },
  tea: (c) => {
    // ince belli çay bardağı, tabak, buhar
    c.beginPath();
    c.moveTo(22, 26);
    c.lineTo(74, 26);
    c.quadraticCurveTo(72, 46, 60, 53);
    c.quadraticCurveTo(72, 62, 70, 78);
    c.lineTo(26, 78);
    c.quadraticCurveTo(24, 62, 36, 53);
    c.quadraticCurveTo(24, 46, 22, 26);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(48, 84, 36, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(20, 76, 56, 3);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(32, 33);
    c.quadraticCurveTo(36, 44, 42, 50);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(40, 20);
    c.bezierCurveTo(34, 14, 46, 10, 40, 3);
    c.moveTo(58, 20);
    c.bezierCurveTo(52, 14, 64, 10, 58, 3);
    c.stroke();
  },
  clipboard: (c) => {
    rr(c, 16, 16, 64, 74, 9);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    rr(c, 24, 26, 48, 56, 4);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    rr(c, 32, 8, 32, 16, 6);
    c.fill();
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const y of [40, 54, 68]) {
      c.beginPath();
      c.moveTo(29, y);
      c.lineTo(33, y + 4);
      c.lineTo(40, y - 4);
      c.stroke();
      rr(c, 46, y - 2.5, 20, 5, 2.5);
      c.fill();
    }
  },
  checkCircle: (c) => {
    c.beginPath();
    c.arc(48, 48, 40, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(28, 50);
    c.lineTo(42, 64);
    c.lineTo(68, 34);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  },
  globeStar: (c) => {
    c.save();
    c.translate(-6, -6);
    ICONS.globe(c);
    c.restore();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(72, 72, 24, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    starPath(c, 72, 72, 20, 0.5, 5);
    c.fill();
  },
  pairs: (c) => tilePair(c, 'dot'),
  pairsOkey: (c) => tilePair(c, 'star'),
  // Sadece Elden Bitme: üst üste iki taş, üsttekinde tamam işareti
  tilesCheck: (c) => {
    c.save();
    c.translate(32, 52);
    c.rotate(-0.22);
    rr(c, -20, -32, 40, 64, 8);
    c.fill();
    c.restore();
    c.save();
    c.translate(56, 48);
    c.rotate(0.1);
    c.globalCompositeOperation = 'destination-out'; // iki taşın arasındaki ince ara
    rr(c, -30, -42, 60, 84, 13);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    rr(c, -25, -37, 50, 74, 9);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-13, 1);
    c.lineTo(-3, 12);
    c.lineTo(14, -12);
    c.stroke();
    c.restore();
  },
  // Sadece Çift Eli: yan yana, aynı işaretli iki taş
  tilesPair: (c) => {
    for (const x of [5, 51]) {
      rr(c, x, 14, 40, 68, 9);
      c.fill();
    }
    c.globalCompositeOperation = 'destination-out';
    for (const x of [25, 71]) {
      c.beginPath();
      c.arc(x, 48, 11, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  },
  tileBolt: (c) => {
    rr(c, 22, 8, 52, 80, 10);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.moveTo(54, 18);
    c.lineTo(32, 50);
    c.lineTo(46, 50);
    c.lineTo(42, 78);
    c.lineTo(64, 42);
    c.lineTo(50, 42);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';
  },

  // ---------------------------------------------------------------- botlar (§26 G5)
  botRobot: (c) => {
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(48, 14);
    c.lineTo(48, 28);
    c.stroke();
    c.beginPath();
    c.arc(48, 12, 7, 0, Math.PI * 2);
    c.fill();
    rr(c, 18, 28, 60, 50, 14);
    c.fill();
    rr(c, 8, 42, 12, 20, 5);
    c.fill();
    rr(c, 76, 42, 12, 20, 5);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(36, 48, 8, 0, Math.PI * 2);
    c.arc(60, 48, 8, 0, Math.PI * 2);
    c.fill();
    rr(c, 32, 62, 32, 6, 3);
    c.fill();
    c.globalCompositeOperation = 'source-over';
  },
  botCyclops: (c) => {
    // tek gözlü, kubbe başlı, dalgalı etekli küçük yaratık
    c.beginPath();
    c.moveTo(16, 82);
    c.lineTo(16, 48);
    c.arc(48, 48, 32, Math.PI, 0);
    c.lineTo(80, 82);
    c.quadraticCurveTo(74, 72, 69, 82);
    c.quadraticCurveTo(64, 72, 58, 82);
    c.quadraticCurveTo(53, 72, 48, 82);
    c.quadraticCurveTo(43, 72, 38, 82);
    c.quadraticCurveTo(32, 72, 27, 82);
    c.quadraticCurveTo(22, 72, 16, 82);
    c.closePath();
    c.fill();
    // boynuzlar
    c.beginPath();
    c.moveTo(26, 26);
    c.lineTo(20, 8);
    c.lineTo(36, 20);
    c.moveTo(70, 26);
    c.lineTo(76, 8);
    c.lineTo(60, 20);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(48, 46, 14, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.beginPath();
    c.arc(52, 48, 6, 0, Math.PI * 2);
    c.fill();
  },
  botPad: (c) => {
    // oyun kolu
    c.beginPath();
    c.moveTo(26, 28);
    c.lineTo(70, 28);
    c.quadraticCurveTo(88, 28, 90, 52);
    c.quadraticCurveTo(92, 78, 78, 80);
    c.quadraticCurveTo(68, 80, 62, 66);
    c.lineTo(34, 66);
    c.quadraticCurveTo(28, 80, 18, 80);
    c.quadraticCurveTo(4, 78, 6, 52);
    c.quadraticCurveTo(8, 28, 26, 28);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    rr(c, 20, 44, 20, 7, 2);
    c.fill();
    rr(c, 26.5, 37.5, 7, 20, 2);
    c.fill();
    for (const [x, y] of [
      [66, 42],
      [76, 50],
    ]) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  },
};

/** İki eş taş (Çift Eli): arkadaki sola yatık, öndeki sağa; üzerlerinde aynı işaret. */
function tilePair(c: CanvasRenderingContext2D, mark: 'dot' | 'star') {
  const tile = (x: number, y: number, a: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    rr(c, -19, -30, 38, 60, 8);
    c.restore();
  };
  tile(34, 50, -0.2);
  c.fill();
  // öndeki taşın çevresini aç (iki taş ayrı okunsun)
  c.globalCompositeOperation = 'destination-out';
  c.save();
  c.translate(62, 52);
  c.rotate(0.14);
  rr(c, -24, -35, 48, 70, 11);
  c.restore();
  c.fill();
  c.globalCompositeOperation = 'source-over';
  tile(62, 52, 0.14);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  for (const [x, y, a] of [
    [34, 50, -0.2],
    [62, 52, 0.14],
  ]) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    if (mark === 'star') starPath(c, 0, -2, 12, 0.5, 5);
    else {
      c.beginPath();
      c.arc(0, -4, 8, 0, Math.PI * 2);
    }
    c.fill();
    c.restore();
  }
  c.globalCompositeOperation = 'source-over';
}

/** Tüm ikon dokularını (bir kez) oluşturur. */
export function createIcons(scene: Phaser.Scene) {
  for (const name of Object.keys(ICONS) as IconName[]) {
    const key = icon(name);
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, S, S);
    if (!tex) continue;
    const ctx = tex.getContext();
    // önce glifi ayrı bir tuvale çiz, sonra gölgeli olarak bas (destination-out kullanan ikonlar için)
    const tmp = document.createElement('canvas');
    tmp.width = S;
    tmp.height = S;
    const t = tmp.getContext('2d')!;
    t.fillStyle = '#ffffff';
    t.strokeStyle = '#ffffff';
    ICONS[name](t);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowOffsetY = 4;
    ctx.shadowBlur = 0;
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
    tex.refresh();
  }
}
