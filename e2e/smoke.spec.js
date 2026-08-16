// @ts-check
const { test, expect } = require("@playwright/test");

test.describe("Elastic Composer smoke", () => {
  test("loads editor shell", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText(/Composer/i);
    await expect(page.locator("#chordInput")).toBeVisible();
    await expect(page.locator("#playProgBtn")).toBeVisible();
  });

  test("example progression loads and play is enabled", async ({ page }) => {
    await page.goto("/");
    await page.locator('button[data-preset="C,Am,F"]').click();
    await expect(page.locator("#progression .chip")).toHaveCount(3);
    await expect(page.locator("#playProgBtn")).toBeEnabled();
    await expect(page.locator("#keyReadout")).toContainText(/Erkannte Tonart|Detected key/i);
  });

  test("progression playback starts without error", async ({ page }) => {
    await page.goto("/");
    await page.locator('button[data-preset="C,Am,F"]').click();
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    await page.locator("#playProgBtn").click();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
    const voicedOk = await page.evaluate(async () => {
      if (!window.ElasticVoicing) return false;
      var chain = window.ElasticVoicing.voiceProgression([
        { rootPc: 0, intervals: [0, 3, 7], bassPc: 0 },
        { rootPc: 9, intervals: [0, 3, 7], bassPc: 9 },
        { rootPc: 5, intervals: [0, 4, 7], bassPc: 5 },
      ]);
      return chain.length === 3 && chain.every(function (v) { return v.length >= 3; });
    });
    expect(voicedOk).toBe(true);
  });

  test("share handoff accepts min alias from Universe", async ({ page }) => {
    const hash = encodeURIComponent(JSON.stringify({ p: [{ r: 0, q: "min", b: 0 }], bpm: 90 }));
    await page.goto("/#share=" + hash);
    await expect(page.locator("#progression .chip")).toHaveCount(1);
    await expect(page.locator("#progression")).toContainText("Cm");
    await expect(page.locator("#bpmInput")).toHaveValue("90");
  });

  test("chromatic progression shows V and VI roman numerals", async ({ page }) => {
    const hash = encodeURIComponent(JSON.stringify({
      p: [
        { r: 0, q: "m", b: 0 },
        { r: 7, q: "maj", b: 7 },
        { r: 8, q: "maj", b: 8 },
        { r: 5, q: "m", b: 5 },
      ],
    }));
    await page.goto("/#share=" + hash);
    await expect(page.locator("#progression .chip")).toHaveCount(4);
    await expect(page.locator("#progression .deg").nth(0)).toHaveText("i");
    await expect(page.locator("#progression .deg").nth(1)).toHaveText("V");
    await expect(page.locator("#progression .deg").nth(2)).toHaveText("VI");
    await expect(page.locator("#progression .deg").nth(3)).toHaveText("iv");
    await expect(page.locator("#progression .chip-scale").nth(2)).toContainText(/diatonisch|diatonic/i);
  });

  test("groove handoff button builds chord URL", async ({ page }) => {
    await page.goto("/");
    await page.locator('button[data-preset="C,Am,F"]').click();
    const grooveBtn = page.locator("#grooveHandoffBtn");
    await expect(grooveBtn).toBeVisible();
    await expect(grooveBtn).toBeEnabled();
    const href = await page.evaluate(() => {
      if (!window.ElasticHandoff || !window.ElasticHarmony) return "";
      const progression = [{ rootPc: 0, qualityId: "maj", bassPc: 0 }];
      const key = ElasticHarmony.detectKey(progression);
      return ElasticHandoff.buildGrooveUrl(progression, 100, key);
    });
    expect(href).toMatch(/elasticgroove\.app\/\?from=composer&bpm=100#c=/);
  });
});
