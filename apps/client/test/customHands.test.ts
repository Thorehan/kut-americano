import { describe, expect, it, vi } from "vitest";
import type { CustomContract } from "@kut/core";

// net/connection sunucu adresini location'dan seçer (Node'da yok)
vi.hoisted(
  () =>
    void ((globalThis as { location?: unknown }).location ??= {
      hostname: "localhost",
      search: "",
    }),
);

import {
  MY_HANDS_MAX,
  customHandsOn,
  customKey,
  packCustoms,
  parseHands,
} from "../src/customHands";

const cift: CustomContract = {
  reqs: [
    { kind: "cift", size: 2 },
    { kind: "kut", size: 3 },
  ],
};
const ciftTers: CustomContract = {
  reqs: [
    { kind: "kut", size: 3 },
    { kind: "cift", size: 2 },
  ],
};
const seri: CustomContract = { reqs: [{ kind: "seri", size: 7 }] };
const kut: CustomContract = { reqs: [{ kind: "kut", size: 4 }] };

describe("§82 Faz 3: özel eller (istemci)", () => {
  it("yetenek bildirilmedikçe arayüz kapalıdır", () => {
    expect(customHandsOn()).toBe(false);
  });

  it("kimlik istek sırasından bağımsızdır", () => {
    expect(customKey(cift)).toBe(customKey(ciftTers));
    expect(customKey(cift)).not.toBe(customKey(seri));
  });

  it("kayıt: bozuk ve yinelenen tanım atılır, ötekiler kalır; en çok 10", () => {
    expect(parseHands(null)).toEqual([]);
    expect(parseHands("{bozuk")).toEqual([]);
    expect(parseHands('{"a":1}')).toEqual([]);
    expect(
      parseHands(
        JSON.stringify([
          cift,
          { reqs: [{ kind: "seri", size: 99 }] },
          ciftTers,
          seri,
        ]),
      ),
    ).toEqual([cift, seri]);
    const many = [3, 4, 5, 6, 7].flatMap((size) =>
      [1, 2].map((n) => ({
        reqs: Array.from({ length: n }, () => ({ kind: "seri", size })),
      })),
    );
    const more = [...many, kut, cift];
    expect(parseHands(JSON.stringify(more))).toHaveLength(MY_HANDS_MAX);
  });

  it("odaya gidecek listeler: kullanılmayan tanım atılır, numaralar iki listede birlikte yenilenir", () => {
    expect(
      packCustoms([0, 102], [101, 5, 102, 102], [cift, seri, kut]),
    ).toEqual({
      rules: [0, 101],
      order: [100, 5, 101, 101],
      customs: [seri, kut],
    });
    expect(packCustoms(null, null, [cift])).toEqual({
      rules: null,
      order: null,
      customs: [],
    });
    expect(packCustoms([3, 105], null, [cift])).toEqual({
      rules: [3],
      order: null,
      customs: [],
    });
    expect(packCustoms([105], null, [cift])).toEqual({
      rules: null,
      order: null,
      customs: [],
    });
  });
});
