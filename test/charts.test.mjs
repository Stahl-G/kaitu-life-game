import assert from "node:assert/strict";
import { test } from "node:test";
import { lineChart } from "../dist/ui/charts.js";

test("the net-worth chart fits both lines and their end dots between its outer grid lines", () => {
  for (const [base, you] of [
    [[100000, 120000], [110000, 173000]],
    [[-61300, 130000], [130000, -87000]],
    [[-75000, -102000], [-100000, -10500]],
    [[0, 0], [0, 0]],
    [[50000, 50000], [50000, 50000]],
  ]) {
    for (const size of [{}, { width: 300, height: 150 }]) {
      const marks = size.width ? [{ index: 1, label: "Job change" }] : [];
      const svg = lineChart([2026, 2027], [
        { label: "Carrying on", values: base, tone: "base" },
        { label: "Your choices", values: you, tone: "you" },
      ], marks, size);
      const grid = [...svg.matchAll(/<line x1="[^"]+" x2="[^"]+" y1="([^"]+)"[^>]+class="grid"/g)]
        .map(match => Number(match[1]));
      const top = Math.min(...grid);
      const bottom = Math.max(...grid);
      assert.ok(top < bottom);
      const lines = [...svg.matchAll(/<polyline points="([^"]+)"/g)];
      const dots = [...svg.matchAll(/<circle cx="[^"]+" cy="([^"]+)"/g)];
      assert.equal(lines.length, 2);
      assert.equal(dots.length, 2);
      const labels = [...svg.matchAll(/<text x="[^"]+" y="([^"]+)" class="end-label"/g)];
      assert.equal(labels.length, 2);
      for (const label of labels) {
        const center = Number(label[1]) - 4;
        assert.ok(top <= center && center <= bottom);
      }
      for (const [index, match] of lines.entries()) {
        const ys = match[1].split(" ").map(point => Number(point.split(",")[1]));
        for (const y of [...ys, Number(dots[index][1])]) {
          assert.ok(top <= y && y <= bottom, `${y} outside [${top}, ${bottom}]`);
        }
      }
    }
  }
});
