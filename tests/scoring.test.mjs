import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

// scoring.ts가 쓰는 "@/" 별칭과 JSON import를 Node에서 그대로 읽게 한다.
const root = new URL("../", import.meta.url).href;
registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier.startsWith("@/")
        ? `${root}${specifier.slice(2)}${specifier.endsWith(".json") ? "" : ".ts"}`
        : specifier,
      context,
    ),
  load: (url, context, next) =>
    url.endsWith(".json")
      ? {
          format: "module",
          shortCircuit: true,
          source: `export default ${readFileSync(new URL(url), "utf8")}`,
        }
      : next(url, context),
});
const { STORY_EPISODES, getItemsForEpisodeSlot } = await import(
  "../lib/story-data.ts"
);
const { scoreOutfit } = await import("../lib/scoring.ts");

test("모든 조합에서 항목 합계와 총점이 다르면 이유를 알려 준다", () => {
  for (const episode of STORY_EPISODES) {
    const [tops, bottoms, shoes, accessories] = [
      "top",
      "bottom",
      "shoes",
      "accessory",
    ].map((slot) => getItemsForEpisodeSlot(episode, slot));
    for (const a of tops)
      for (const b of bottoms)
        for (const c of shoes)
          for (const d of accessories) {
            const ids = [a.id, b.id, c.id, d.id];
            const result = scoreOutfit(episode, ids, 5);
            const sum = Object.values(result.breakdown).reduce(
              (total, points) => total + points,
              0,
            );
            assert.equal(
              result.scoreNotes.length > 0,
              result.total !== sum,
              `${episode.slug}: ${ids} (${sum} → ${result.total})`,
            );
          }
  }
});

test("필수 준비가 빠지면 무엇이 빠졌는지와 상한을 말한다", () => {
  const result = scoreOutfit(
    STORY_EPISODES[0],
    ["sports-hoodie", "active-pants", "dress-shoes", "rescue-cap"],
    0,
  );
  assert.equal(result.total, 59);
  assert.deepEqual(result.scoreNotes, [
    "꼭 필요한 준비(안전하게 디딜 신발)가 빠져서 총점은 59점까지만 받을 수 있어요.",
  ]);
});
