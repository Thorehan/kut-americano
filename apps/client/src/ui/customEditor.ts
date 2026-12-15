import Phaser from "phaser";
import {
  CONTRACTS,
  CUSTOM_LEVEL_NAMES,
  CUSTOM_MAX_ROWS,
  CUSTOM_MAX_SERI,
  CUSTOM_MAX_TILES,
  customName,
  customRows,
  customTileCount,
  validateCustomContract,
  type CustomContract,
  type CustomLevel,
  type CustomRow,
  type Difficulty,
  type Tile,
} from "@kut/core";
import { deleteHand, saveHand } from "../customHands";
import { askDifficulty, knownDifficulty } from "../difficulty";
import { GAME_H, GAME_W, UI } from "../layout";
import { tileKey } from "../textures";
import { Button } from "./Button";
import { icon } from "./icons";
import { showNotice } from "./notice";
import { header, panel, popIn, popOut, txt } from "./text";

/**
 * "Özel el" penceresi (§82 Faz 3): kurucu açılışta istenenleri satır satır kurar (tür · boy · adet),
 * sağda ad, örnek taşlar, taş sayacı ve zorluk canlı görünür. Serbest metin yok: ad tanımdan üretilir.
 * Dokunma alanları 86×86 dünya px (812×375'te ≈ 44,8 CSS px), birbirine binmez.
 */
export interface CustomEditorOpts {
  /** Uyarılarda geçen liste adı (verilmezse "Özel ellerim"). */
  listName?: string;
  depth: number;
  /** Düzenlenecek kayıtlı el (yoksa yeni). */
  edit?: CustomContract;
  onSaved: (def: CustomContract, old?: CustomContract) => void;
  onDeleted?: (def: CustomContract) => void;
}

const HIT = 86;
const KINDS: [CustomRow["kind"], string][] = [
  ["kut", "Küt"],
  ["seri", "Seri"],
  ["cift", "Çift"],
];
const SIZES: Record<CustomRow["kind"], [number, number]> = {
  kut: [3, 4],
  seri: [3, CUSTOM_MAX_SERI],
  cift: [2, 2],
};
export const LEVEL_COLORS: Record<CustomLevel, number> = {
  kolay: 0x2e9a5c,
  orta: 0xb7791f,
  zor: 0xc2571b,
  cokZor: 0xc0453a,
};

/** "%40"; benzetimde neredeyse hiç açılmadıysa "%1'den az". */
export const percentText = (p: number): string =>
  p < 1 ? "%1'den az" : `%${Math.round(p)}`;

const COLORS = ["red", "yellow", "blue", "black"] as const;

/** Örnek açılış taşları (yalnız görsel): her istek için farklı sayı / renk. */
export function sampleTiles(def: CustomContract): Tile[][] {
  const n = { kut: 0, seri: 0, cift: 0 };
  let id = 0;
  const t = (color: (typeof COLORS)[number], value: number): Tile => ({
    id: id++,
    color,
    value,
    joker: false,
  });
  return def.reqs.map((r) => {
    const k = n[r.kind]++;
    if (r.kind === "kut")
      return COLORS.slice(0, r.size).map((c) => t(c, [7, 2, 10, 12][k % 4]));
    if (r.kind === "cift") {
      const [c, v] = (
        [
          ["red", 5],
          ["blue", 11],
          ["black", 9],
          ["yellow", 3],
          ["red", 13],
          ["blue", 1],
          ["black", 6],
        ] as const
      )[k % 7];
      return [t(c, v), t(c, v)];
    }
    const from = Math.min([5, 1, 8, 4][k % 4], 14 - r.size);
    return Array.from({ length: r.size }, (_, i) =>
      t((["blue", "red", "black", "yellow"] as const)[k % 4], from + i),
    );
  });
}

export function openCustomEditor(
  scene: Phaser.Scene,
  o: CustomEditorOpts,
): Phaser.GameObjects.Container {
  const listName = o.listName ?? "Özel ellerim";
  const rows: CustomRow[] = o.edit
    ? customRows(o.edit).map((r) => ({ ...r }))
    : [
        { kind: "cift", size: 2, count: 2 },
        { kind: "kut", size: 3, count: 2 },
      ];
  const c = scene.add.container(0, 0).setDepth(o.depth);
  c.add(
    scene.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65)
      .setOrigin(0)
      .setInteractive(),
  );
  const W = 1220;
  const H = 650;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 8;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, o.edit ? "ÖZEL ELİ DÜZENLE" : "ÖZEL EL"));
  const body = scene.add.container(0, 0);
  c.add(body);

  let closed = false;
  let timer: Phaser.Time.TimerEvent | null = null;
  const close = () => {
    if (closed) return;
    closed = true;
    timer?.remove(false);
    popOut(scene, c);
  };
  const defOf = (): CustomContract => ({
    reqs: rows.flatMap((r) =>
      Array.from({ length: r.count }, () => ({ kind: r.kind, size: r.size })),
    ),
  });

  const lx = x0 + 24;
  const RW = 812; // istek satırının genişliği
  const RH = 80;
  const PITCH = 88;
  const ry = y0 + 72; // ilk satırın üstü
  const px = lx + RW + 20; // önizleme sütunu
  const pw = x0 + W - 24 - px;

  const draw = () => {
    if (closed) return;
    body.removeAll(true);
    const add = (...os: Phaser.GameObjects.GameObject[]) => body.add(os);
    add(
      txt(
        scene,
        lx + 4,
        y0 + 50,
        "Açılışta istenenler",
        18,
        UI.muted,
        800,
      ).setOrigin(0, 0.5),
    );
    rows.forEach((r, i) => {
      const y = ry + i * PITCH;
      const cy = y + RH / 2;
      const rg = scene.add.graphics();
      panel(rg, lx, y, RW, RH, 14, UI.panelHi, 0.95);
      add(rg);
      KINDS.forEach(([k, label], j) => {
        const b = new Button(
          scene,
          lx + 54 + j * PITCH,
          cy,
          80,
          54,
          label,
          () => {
            if (r.kind === k) return;
            r.kind = k;
            r.size = Phaser.Math.Clamp(r.size, ...SIZES[k]);
            draw();
          },
          UI.slate,
          19,
        ).setHitSize(HIT, HIT);
        add(b.setSelected(r.kind === k, UI.slate));
      });
      const step = (
        cx: number,
        label: string,
        val: string,
        lo: boolean,
        hi: boolean,
        fn: (d: number) => void,
      ) => {
        add(txt(scene, cx, y + 17, label, 15, UI.muted, 800).setOrigin(0.5));
        add(
          txt(
            scene,
            cx,
            y + 48,
            val,
            26,
            lo && hi ? UI.muted : UI.cream,
            900,
          ).setOrigin(0.5),
        );
        if (lo && hi) return; // Çift hep 2 taş: düğme yok
        const mk = (d: number, off: boolean) => {
          const b = new Button(
            scene,
            cx + d * 61,
            cy,
            58,
            54,
            d < 0 ? "−" : "+",
            () => fn(d),
            UI.slate,
            30,
          ).setHitSize(HIT, HIT);
          add(b.setEnabled(!off));
        };
        mk(-1, lo);
        mk(1, hi);
      };
      const [min, max] = SIZES[r.kind];
      step(
        lx + 391,
        "Boy",
        String(r.size),
        r.size <= min,
        r.size >= max,
        (d) => {
          r.size += d;
          draw();
        },
      );
      step(
        lx + 609,
        "Adet",
        `×${r.count}`,
        r.count <= 1,
        (r.count + 1) * r.size > CUSTOM_MAX_TILES,
        (d) => {
          r.count += d;
          draw();
        },
      );
      add(
        new Button(
          scene,
          lx + RW - 48,
          cy,
          54,
          54,
          "",
          () => {
            rows.splice(i, 1);
            draw();
          },
          UI.red,
        )
          .setIcon(icon("close"), 24)
          .setHitSize(HIT, HIT),
      );
    });
    const ay = ry + rows.length * PITCH + 28;
    const full = rows.length >= CUSTOM_MAX_ROWS;
    add(
      new Button(
        scene,
        lx + RW / 2,
        ay,
        280,
        52,
        "+ İstek ekle",
        () => {
          // sıradaki kullanılmayan tür + boy: yeni satır var olanla birleşmesin
          const next = (
            [
              ["seri", 3],
              ["kut", 3],
              ["cift", 2],
              ["kut", 4],
              ["seri", 4],
            ] as const
          ).find(([k, n]) => !rows.some((r) => r.kind === k && r.size === n));
          const [kind, size] = next ?? ["seri", 5];
          rows.push({ kind, size, count: 1 });
          draw();
        },
        UI.blue,
        20,
      ).setEnabled(!full),
    );
    add(
      txt(
        scene,
        lx + 4,
        ay + 46,
        `En çok ${CUSTOM_MAX_ROWS} istek · açılış en çok ${CUSTOM_MAX_TILES} taş · okey her taşın yerine geçer`,
        16,
        UI.muted,
        800,
      ).setOrigin(0, 0.5),
    );
    add(
      txt(
        scene,
        lx + 4,
        ay + 70,
        "Özel elli oyun istatistik, rozet, görev ve sıralamaya sayılmaz",
        16,
        UI.muted,
        800,
      ).setOrigin(0, 0.5),
    );

    // ---- önizleme
    const def = defOf();
    const check = validateCustomContract(def);
    const total = customTileCount(def);
    const over = total > CUSTOM_MAX_TILES;
    const PH = 348;
    const pg = scene.add.graphics();
    panel(pg, px, ry, pw, PH, 14, 0x0b2a2e, 0.95);
    add(pg);
    const ix = px + 26;
    const iw = pw - 52;
    const name = txt(
      scene,
      px + pw / 2,
      ry + 42,
      rows.length ? customName(check.ok ? check.def : def) : "—",
      22,
      UI.goldHex,
      900,
      { align: "center", wordWrap: { width: Math.floor(pw * 0.8) } },
    ).setOrigin(0.5);
    if (name.height > 60) name.setFontSize(18);
    name.setY(ry + Math.max(42, 24 + name.height / 2));
    add(name);
    const k = 0.27;
    const tw = 104 * k;
    const th = 144 * k;
    let gx = ix;
    let gy = ry + 86;
    for (const grp of sampleTiles(check.ok ? check.def : def)) {
      const gw = grp.length * (tw + 2) - 2;
      if (gx + gw > ix + iw) {
        gx = ix;
        gy += th + 6;
      }
      if (gy + th > ry + 222) break; // sınırı aşan tanımda örnek kesilir (zaten kaydedilemez)
      grp.forEach((t, j) =>
        add(
          scene.add
            .image(gx + tw / 2 + j * (tw + 2), gy + th / 2, tileKey(t))
            .setScale(k),
        ),
      );
      gx += gw + 12;
    }
    add(
      txt(scene, ix, ry + 233, "Açılış", 17, UI.muted, 800).setOrigin(0, 0.5),
    );
    add(
      txt(
        scene,
        ix + iw,
        ry + 233,
        `${total} / ${CUSTOM_MAX_TILES} taş`,
        20,
        over ? UI.redHex : UI.cream,
        900,
      ).setOrigin(1, 0.5),
    );
    const bar = scene.add.graphics();
    bar.fillStyle(0x06191b, 1).fillRoundedRect(ix, ry + 247, iw, 12, 6);
    if (total)
      bar
        .fillStyle(over ? UI.red : UI.green, 1)
        .fillRoundedRect(
          ix,
          ry + 247,
          Math.max(12, Math.min(1, total / CUSTOM_MAX_TILES) * iw),
          12,
          6,
        );
    add(bar);
    add(
      txt(scene, ix, ry + 283, "Zorluk", 17, UI.muted, 800).setOrigin(0, 0.5),
    );
    const chip = scene.add.graphics();
    const level = txt(
      scene,
      ix + iw - 60,
      ry + 283,
      "",
      17,
      "#ffffff",
      900,
    ).setOrigin(0.5);
    const rate = txt(scene, ix, ry + 313, "", 15, UI.muted, 800).setOrigin(
      0,
      0.5,
    );
    add(chip, level, rate);
    const paint = (d: Difficulty | null, wait: boolean) => {
      if (!level.active) return;
      chip.clear();
      level.setText(d ? CUSTOM_LEVEL_NAMES[d.level] : wait ? "…" : "—");
      if (d)
        chip
          .fillStyle(LEVEL_COLORS[d.level], 1)
          .fillRoundedRect(ix + iw - 120, ry + 267, 120, 32, 16);
      rate.setText(
        d
          ? `10 çekişte açılabilme ≈ ${percentText(d.percent)}`
          : wait
            ? "Hesaplanıyor…"
            : "",
      );
    };
    timer?.remove(false);
    timer = null;
    if (!check.ok) paint(null, false);
    else {
      const hit = knownDifficulty(check.def);
      paint(hit ?? null, !hit);
      if (!hit)
        timer = scene.time.delayedCall(300, () =>
          askDifficulty(check.def, (d) => paint(d, false)),
        );
    }
    // ---- neden kutusu (geçersiz) ya da "hazır elle aynı" bilgisi
    const note = !check.ok
      ? check.text
      : check.sameAs !== undefined
        ? `Hazır "${CONTRACTS[check.sameAs].name}" eliyle aynı. Böyle kaydedersen oyun yine özel sayılır.`
        : "";
    if (note) {
      const nh = 92;
      const ny = ry + PH + 14;
      const ng = scene.add.graphics();
      panel(
        ng,
        px,
        ny,
        pw,
        nh,
        12,
        check.ok ? 0x143a5c : 0x3a1714,
        0.95,
        check.ok ? UI.blue : UI.red,
        0.9,
      );
      add(ng);
      const nt = txt(
        scene,
        px + pw / 2,
        ny + nh / 2,
        note,
        16,
        check.ok ? "#cfe6ff" : UI.redHex,
        800,
        { align: "center", wordWrap: { width: Math.floor((pw - 32) * 0.94) } },
      ).setOrigin(0.5);
      if (nt.height > nh - 16) nt.setFontSize(15);
      add(nt);
    }
    // ---- alt düğmeler
    const by = y0 + H - 24 - 28;
    if (o.edit) {
      const old = o.edit;
      add(
        new Button(
          scene,
          lx + 80,
          by,
          160,
          56,
          "Sil",
          () => {
            deleteHand(old);
            close();
            o.onDeleted?.(old);
          },
          UI.red,
          20,
        ).setHitSize(160, HIT),
      );
    }
    add(
      new Button(
        scene,
        GAME_W / 2 - 125,
        by,
        220,
        56,
        "Vazgeç",
        close,
        UI.slate,
        20,
      ).setHitSize(220, HIT),
    );
    add(
      new Button(
        scene,
        GAME_W / 2 + 125,
        by,
        220,
        56,
        "Kaydet",
        () => {
          if (!check.ok) return;
          const r = saveHand(check.def, o.edit);
          if (r === "var")
            return showNotice(
              scene,
              "warn",
              `Bu el zaten ${listName} listesinde`,
            );
          if (r === "dolu")
            return showNotice(
              scene,
              "warn",
              `${listName} dolu (en çok 10): önce birini sil`,
            );
          if (r === "hata")
            showNotice(
              scene,
              "warn",
              "Cihaza kaydedilemedi; el yalnız bu odada kullanılır",
            );
          close();
          o.onSaved(check.def, o.edit);
        },
        UI.green,
        20,
      )
        .setIcon(icon("check"), 22)
        .setHitSize(220, HIT)
        .setEnabled(check.ok),
    );
  };
  draw();
  popIn(scene, c);
  return c;
}
