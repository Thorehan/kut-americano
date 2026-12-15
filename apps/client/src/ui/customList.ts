import Phaser from "phaser";
import {
  CUSTOM_LEVEL_NAMES,
  customName,
  customShortName,
  customTileCount,
  type CustomContract,
} from "@kut/core";
import { MY_HANDS_MAX, customKey, myHands, withMine } from "../customHands";
import { askDifficulty } from "../difficulty";
import { GAME_H, GAME_W, UI } from "../layout";
import { Button } from "./Button";
import { openCustomEditor, percentText } from "./customEditor";
import { icon } from "./icons";
import { showNotice } from "./notice";
import { fitText, header, panel, popIn, popOut, pressable, txt } from "./text";

/**
 * "Özel ellerim" (§82 Faz 3): cihazdaki özel eller, 2 sütun × 5 satır.
 * - 'sec' (Elleri seç): satıra dokununca işaretlenir.
 * - 'adet' (Gelişmiş): − n + ; aynı el birden çok oynanabilir.
 * Kalem düğmesi düzenler (silme de orada).
 */
export interface CustomListOpts {
  depth: number;
  mode: "sec" | "adet";
  /** Listenin ekrandaki adı: odada "Özel ellerim" (verilmezse), botlu oyunda "Kendi ellerim". */
  name?: string;
  /** Odada / seçimde kullanılan tanımlar (cihazda olmayan da listelenir). */
  used: () => readonly CustomContract[];
  /** Bu elin seçili adedi ('sec' kipinde 0 / 1). */
  count: (def: CustomContract) => number;
  /** +1 / −1; false dönerse değişmedi (sınır; uyarıyı çağıran gösterir). */
  change: (def: CustomContract, d: 1 | -1) => boolean;
  /** Düzenlenen el seçiliyse yenisi onun yerine geçer; silinen el seçimden düşer (next yok). */
  replaced: (old: CustomContract, next?: CustomContract) => void;
  /** "Yalnız özel eller": hazır ellerin işareti kalkar (yalnız 'sec'). */
  onlyCustom?: () => void;
  onClose?: () => void;
}

export function openCustomList(
  scene: Phaser.Scene,
  o: CustomListOpts,
): Phaser.GameObjects.Container {
  const name = o.name ?? "Özel ellerim";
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
  c.add(header(scene, GAME_W / 2, y0, name.toLocaleUpperCase("tr")));
  const body = scene.add.container(0, 0);
  c.add(body);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    popOut(scene, c);
    o.onClose?.();
  };
  const edit = (def?: CustomContract) => {
    if (!def && myHands().length >= MY_HANDS_MAX)
      return showNotice(
        scene,
        "warn",
        `${name} dolu (en çok ${MY_HANDS_MAX}): önce birini sil`,
      );
    openCustomEditor(scene, {
      depth: o.depth + 10,
      listName: name,
      edit: def,
      onSaved: (next, old) => {
        if (old) o.replaced(old, next);
        else o.change(next, 1);
        draw();
      },
      onDeleted: (old) => {
        o.replaced(old);
        draw();
      },
    });
  };
  const draw = () => {
    if (closed) return;
    body.removeAll(true);
    const list = withMine(o.used()).slice(0, MY_HANDS_MAX);
    const mine = new Set(myHands().map(customKey));
    body.add(
      txt(
        scene,
        GAME_W / 2,
        y0 + 50,
        `${mine.size} / ${MY_HANDS_MAX} kayıtlı · bu cihazda saklanır · özel elli oyun istatistiğe sayılmaz`,
        17,
        UI.muted,
        800,
      ).setOrigin(0.5),
    );
    const PITCH = 92;
    const RH = 84;
    const CW = (W - 48 - 16) / 2;
    if (!list.length)
      body.add(
        txt(
          scene,
          GAME_W / 2,
          y0 + 270,
          "Henüz özel elin yok.\nÇift, küt ve seriyi karıştırıp kendi kuralını kur.",
          22,
          UI.cream,
          800,
          { align: "center", lineSpacing: 8 },
        ).setOrigin(0.5),
      );
    list.forEach((def, i) => {
      const x = x0 + 24 + (i % 2) * (CW + 16);
      const y = y0 + 76 + Math.floor(i / 2) * PITCH;
      const cy = y + RH / 2;
      const n = o.count(def);
      const rg = scene.add.graphics();
      panel(
        rg,
        x,
        y,
        CW,
        RH,
        14,
        n ? 0x2a4f2f : UI.panelHi,
        0.95,
        n ? UI.gold : UI.stroke,
        n ? 1 : 0.6,
      );
      body.add(rg);
      const own = mine.has(customKey(def));
      const right = own ? x + CW - 96 : x + CW - 16; // kalemin solu
      let left = x + 20;
      if (o.mode === "sec") {
        const bg = scene.add.graphics();
        bg.fillStyle(0x06191b, 0.6).fillRoundedRect(x + 20, cy - 17, 34, 34, 9);
        bg.lineStyle(2, n ? UI.gold : 0xa9d2cb, 0.9).strokeRoundedRect(
          x + 20,
          cy - 17,
          34,
          34,
          9,
        );
        body.add(bg);
        if (n)
          body.add(
            scene.add
              .image(x + 37, cy, icon("check"))
              .setScale(0.25)
              .setTint(UI.gold),
          );
        left = x + 70;
        const z = scene.add
          .zone(x, y - 2, right - x, RH + 4)
          .setOrigin(0)
          .setInteractive({ useHandCursor: true });
        body.add(z);
        pressable(
          z,
          () => {
            if (o.change(def, n ? -1 : 1)) draw();
          },
          14,
        );
      } else {
        const step = (bx: number, d: 1 | -1) => {
          const b = new Button(
            scene,
            bx,
            cy,
            58,
            54,
            d < 0 ? "−" : "+",
            () => {
              if ((d > 0 || n) && o.change(def, d)) draw();
            },
            UI.slate,
            30,
          ).setHitSize(86, 86);
          body.add(b.setAlpha(d < 0 && !n ? 0.42 : 1));
        };
        step(x + 46, -1);
        body.add(
          txt(
            scene,
            x + 105,
            cy,
            String(n),
            26,
            n ? UI.goldHex : UI.muted,
            900,
          ).setOrigin(0.5),
        );
        step(x + 164, 1);
        left = x + 214;
      }
      const room = right - left - 8;
      const name = txt(
        scene,
        left,
        cy - 14,
        customName(def),
        21,
        "#ffffff",
        900,
      ).setOrigin(0, 0.5);
      for (let fs = 20; name.width > room && fs >= 16; fs--)
        name.setFontSize(fs);
      if (name.width > room) fitText(name, customShortName(def), room, 21, 15); // dört istekli el: kısa biçim
      const sub = txt(
        scene,
        left,
        cy + 17,
        `${customTileCount(def)} taş`,
        16,
        UI.muted,
        800,
      ).setOrigin(0, 0.5);
      body.add([name, sub]);
      askDifficulty(
        def,
        (d) =>
          sub.active &&
          sub.setText(
            `${customTileCount(def)} taş · ${CUSTOM_LEVEL_NAMES[d.level]} (${percentText(d.percent)})`,
          ),
      );
      if (own)
        body.add(
          new Button(
            scene,
            x + CW - 48,
            cy,
            58,
            54,
            "",
            () => edit(def),
            UI.amber,
          )
            .setIcon(icon("edit"), 24)
            .setHitSize(86, 86),
        );
    });
    const by = y0 + H - 24 - 28;
    body.add(
      new Button(
        scene,
        x0 + 24 + 120,
        by,
        240,
        56,
        "Yeni özel el",
        () => edit(),
        UI.blue,
        20,
      )
        .setIcon(icon("plus"), 22)
        .setHitSize(240, 86),
    );
    if (o.onlyCustom)
      body.add(
        new Button(
          scene,
          GAME_W / 2,
          by,
          260,
          56,
          "Yalnız özel eller",
          () => {
            if (!list.length)
              return showNotice(scene, "warn", "Önce bir özel el oluştur");
            o.onlyCustom!();
            // hiç özel el işaretli değilse hepsi işaretlenir (15 hazır el seçiliyken özel ele yer açmanın tek dokunuşluk yolu)
            if (!list.some((d) => o.count(d)))
              list.forEach((d) => o.change(d, 1));
            draw();
            showNotice(scene, "info", "Hazır ellerin işareti kaldırıldı");
          },
          UI.slate,
          19,
        ).setHitSize(260, 86),
      );
    body.add(
      new Button(
        scene,
        x0 + W - 24 - 100,
        by,
        200,
        56,
        "Tamam",
        close,
        UI.green,
        20,
      )
        .setIcon(icon("check"), 22)
        .setHitSize(200, 86),
    );
  };
  draw();
  popIn(scene, c);
  return c;
}
