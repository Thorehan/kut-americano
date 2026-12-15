import {
  customDifficulty,
  type CustomContract,
  type Difficulty,
} from "@kut/core";
import { customKey } from "./customHands";

/** Özel el zorluğu: Web Worker'da, tanım başına bir kez (sonuç önbellekte). */
const cache = new Map<string, Difficulty>();
const waiting = new Map<
  number,
  { key: string; def: CustomContract; done: ((d: Difficulty) => void)[] }
>();
let worker: Worker | null | undefined;
let seq = 0;

function finish(id: number, d: Difficulty) {
  const w = waiting.get(id);
  if (!w) return;
  waiting.delete(id);
  cache.set(w.key, d);
  w.done.forEach((f) => f(d));
}

/** İş parçacığı açılamadı: az örnekle ana iş parçacığında (kaba ama takılmaz). */
function local(id: number) {
  const w = waiting.get(id);
  if (w)
    setTimeout(
      () => finish(id, customDifficulty(w.def.reqs, { samples: 60 })),
      0,
    );
}

function get(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./difficulty.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e: MessageEvent<{ id: number; result: Difficulty }>) =>
      finish(e.data.id, e.data.result);
    worker.onerror = () => {
      worker = null;
      [...waiting.keys()].forEach(local);
    };
  } catch {
    worker = null;
  }
  return worker;
}

export const knownDifficulty = (def: CustomContract): Difficulty | undefined =>
  cache.get(customKey(def));

export function askDifficulty(
  def: CustomContract,
  done: (d: Difficulty) => void,
) {
  const key = customKey(def);
  const hit = cache.get(key);
  if (hit) return done(hit);
  const same = [...waiting.values()].find((w) => w.key === key);
  if (same) return void same.done.push(done);
  const id = ++seq;
  waiting.set(id, { key, def, done: [done] });
  const w = get();
  if (w) w.postMessage({ id, reqs: def.reqs });
  else local(id);
}
