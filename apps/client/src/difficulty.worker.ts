import { customDifficulty, type Requirement } from "@kut/core";

/** Özel el zorluğu (§82): benzetim oyunun karesini düşürmesin diye ayrı iş parçacığında koşar. */
self.onmessage = (e: MessageEvent<{ id: number; reqs: Requirement[] }>) => {
  const { id, reqs } = e.data;
  self.postMessage({ id, result: customDifficulty(reqs, { samples: 400 }) });
};
