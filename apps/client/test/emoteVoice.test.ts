import { describe, expect, it } from "vitest";
import {
  EMOTE_BG,
  emoteBackGain,
  VOICE_MAX_GAIN,
  VOICE_PEAK,
  VoiceLoader,
  peakOf,
  voiceGain,
  voiceKeyOf,
} from "../src/emoteVoice";

function loader(
  urls: Record<string, string>,
  bytes: Record<string, number | null> = {},
) {
  const asked: string[] = [];
  const idle: (() => void)[] = [];
  const l = new VoiceLoader(
    urls,
    (u) => {
      asked.push(u);
      const n = bytes[u];
      return Promise.resolve(n ? new ArrayBuffer(n) : null);
    },
    (cb) => idle.push(cb),
  );
  return { l, asked, runIdle: () => idle.splice(0).forEach((f) => f()) };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("K22 emote ön sesi", () => {
  it("dosya adından anahtar", () => {
    expect(voiceKeyOf("./assets/emote-ses/gul.m4a")).toBe("gul");
    expect(voiceKeyOf("/x/emote-ses/Selam.M4A")).toBe("selam");
    expect(voiceKeyOf("./assets/emote-ses/README.md")).toBeNull();
  });

  it("her dosya aynı tepe düzeyinde çalar; çok kısık kayıt sınırsız yükseltilmez", () => {
    expect(voiceGain(0.9) * 0.9).toBeCloseTo(VOICE_PEAK);
    expect(voiceGain(0.01)).toBe(VOICE_MAX_GAIN);
    expect(voiceGain(0)).toBe(0);
    expect(peakOf(new Float32Array([0.1, -0.5, 0.3]))).toBe(0.5);
  });

  it("arka ses: ön ses varsa %40, yoksa tam düzey", () => {
    expect(EMOTE_BG).toBe(0.4);
    expect(emoteBackGain(true)).toBe(0.4);
    expect(emoteBackGain(false)).toBe(1);
  });

  it("dosya yoksa hiç istek gitmez", () => {
    const { l, asked, runIdle } = loader({});
    l.start(false);
    runIdle();
    expect(asked).toEqual([]);
    expect(l.state).toBe("done");
  });

  it("boşta indirir, bir kez", async () => {
    const { l, asked, runIdle } = loader(
      { gul: "g.m4a", vay: "v.m4a" },
      { "g.m4a": 10, "v.m4a": 12 },
    );
    l.start(false);
    expect(asked).toEqual([]); // boşa çıkmadan istek yok
    runIdle();
    l.start(false);
    runIdle();
    expect(asked).toEqual(["g.m4a", "v.m4a"]);
    await tick();
    expect(l.take().map(([k]) => k)).toEqual(["gul", "vay"]);
    expect(l.take()).toEqual([]);
    expect(l.state).toBe("done");
  });

  it("sessiz kipte indirmez; ses açılınca indirir", () => {
    const { l, asked, runIdle } = loader({ gul: "g.m4a" }, { "g.m4a": 10 });
    l.start(true);
    runIdle();
    expect(asked).toEqual([]);
    expect(l.state).toBe("waiting");
    l.unmuted();
    runIdle();
    expect(asked).toEqual(["g.m4a"]);
  });

  it("gelmeyen dosya sessizce atlanır", async () => {
    const { l, runIdle } = loader(
      { gul: "g.m4a", vay: "v.m4a" },
      { "g.m4a": 10, "v.m4a": null },
    );
    l.start(false);
    runIdle();
    await tick();
    expect(l.take().map(([k]) => k)).toEqual(["gul"]);
    expect(l.state).toBe("done");
  });
});
