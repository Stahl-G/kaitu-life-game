import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleCard } from "../dist/card.js";
import { defaultPick } from "../dist/choices.js";
import { continueRun, simulate } from "../dist/simulation.js";
import { locale, setLocale } from "../dist/ui/dom.js";
import { replayPage } from "../dist/ui/ending.js";
import { homePage } from "../dist/ui/pages.js";
import { moneyDrawer, playPage, restartDialog, timebar } from "../dist/ui/play.js";
import { app } from "../dist/ui/state.js";

test("opening choices, settled chapters and the history view keep their own dates and progress", () => {
  const card = sampleCard(0, "zh");
  card.life.parents = "over-70";
  const config = { card, year: 2026, years: 10, mode: "reality", worldSeed: "clock", lifeSeed: "clock-life", decisions: {}, plans: {} };
  const run = simulate(config);
  Object.assign(app, { config, run, shown: 0, atEnd: true, progress: 1, moneyTab: "year" });

  function expectClock(year, age, number, state, progress) {
    const bar = timebar();
    assert.ok(bar.includes(`<strong>${year}</strong><span>${age} 岁</span>`));
    assert.ok(bar.includes(`第 ${number} / ${config.years} 年`));
    assert.ok(bar.includes(`data-state="${state}"`));
    assert.ok(bar.includes(`aria-valuenow="${progress}"`));
    assert.ok(bar.includes(`${progress === 100 ? 12 : 1} 月 · ${progress}%`));
  }

  expectClock(2026, card.age, 1, "waiting", 0);
  assert.match(moneyDrawer(), /还没有过完的一年/);
  const p = run.pending;
  const stay = p.choice.options(p.state, p.context).find(option => option.stay);
  config.decisions[p.key] = defaultPick(p.choice, p.state, p.context, stay);
  app.run = continueRun(run, config, p.offset);
  app.shown = app.run.changed.length;

  function expectResume(year) {
    assert.ok(homePage().includes(`回到刚才那一局（${year} 年）`));
    assert.ok(replayPage([]).includes(`这一局停在 ${year} 年。`));
    assert.ok(restartDialog().includes(`这一局停在 ${year} 年。`));
  }
  app.atEnd = false;
  expectResume(2026); // A later choice is known but the current year is still playing.
  app.atEnd = true;
  expectResume(2027);
  expectClock(2027, card.age + 1, 2, "waiting", 0);
  assert.match(playPage(), /2027 年初/);
  assert.match(playPage(), /已结算 · 2026/);
  assert.ok(moneyDrawer().includes(`2026 · ${card.age} 岁`));

  app.review = 0;
  expectClock(2026, card.age, 1, "paused", 100);
  assert.match(timebar(), /回看往年/);
  assert.doesNotMatch(playPage(), /data-action="commit"/);
  expectResume(2027);
  app.review = null;
  expectClock(2027, card.age + 1, 2, "waiting", 0);
  assert.match(playPage(), /data-action="commit"/);

  app.run = simulate(config, { policy: "stay" });
  app.shown = config.years;
  app.atEnd = false;
  expectResume(2035); // The final chapter is computed but its playback is unfinished.
  app.atEnd = true;
  assert.doesNotMatch(replayPage([]), /data-action="back-to-run"/);
  expectClock(2035, card.age + 9, 10, "done", 100);
  app.review = 0;
  expectClock(2026, card.age, 1, "paused", 100);
  assert.match(timebar(), /回看往年/);
});

test("annual accounts show reconcilable amounts to the fen", (t) => {
  const previous = { run: app.run, review: app.review, moneyTab: app.moneyTab };
  const previousLocale = locale();
  t.after(() => {
    Object.assign(app, previous);
    setLocale(previousLocale);
  });
  setLocale("en");
  const journal = {
    opening: 100001,
    entries: [
      { kind: "income", label: "salary", amount: 49 },
      { kind: "income", label: "salary", amount: 49 },
      { kind: "income", label: "bonus", amount: 49 },
      { kind: "expense", label: "investment-fees", amount: 27 },
      { kind: "return", label: "stocks", amount: -38 },
      { kind: "transfer", label: "fund-employee", amount: 456 },
    ],
    closing: 100083,
  };
  app.run = { changed: [{ year: 2030, age: 30, journal, summary: { payroll: null } }] };
  app.review = 0;
  app.moneyTab = "year";
  const html = moneyDrawer();
  assert.match(html, /Opening net worth<\/dt><dd>¥1,000\.01</);
  assert.match(html, /Closing net worth<\/dt><dd>¥1,000\.83</);
  assert.match(html, /Income <b>¥1\.47</);
  assert.match(html, /Salary<\/dt><dd>¥0\.98</);
  assert.match(html, /Bonus<\/dt><dd>¥0\.49</);
  assert.match(html, /Spending <b>¥0\.27</);
  assert.match(html, /Investment fees<\/dt><dd>¥0\.27</);
  assert.match(html, /Changes in value <b>−¥0\.38</);
  assert.match(html, /Your housing fund \(transfer\)<\/dt><dd>¥4\.56</);
});
