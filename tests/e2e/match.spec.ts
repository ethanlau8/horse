import { expect, test, type Page } from "@playwright/test";
import catalogue from "../../data/unit-catalogue.json" with { type: "json" };

test.use({ reducedMotion: "reduce" });

const savedMatchName = "Sandbox · Alice / Bob";
const rngCallsKey = "horse-test-draw-calls";

test("the persisted wheel result waits for the pointer to settle", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await createMatch(page);
  await page.getByRole("button", { name: "Alice places first" }).click();
  await page.getByRole("button", { name: "Spin wheel" }).click();
  await expect(page.getByText("Spinning…", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept result" })).toHaveCount(
    0,
  );
  const wheel = page.locator(".match-play__wheel");
  await expect(wheel).toHaveCSS("animation-name", "settle-wheel");
  const firstTransform = await wheel.evaluate(
    (node) => getComputedStyle(node).transform,
  );
  await expect
    .poll(() => wheel.evaluate((node) => getComputedStyle(node).transform))
    .not.toBe(firstTransform);
  const result = page.getByRole("heading", { level: 4 });
  await expect(result).toBeVisible();
  const original = await result.innerText();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .getByRole("button", { name: "Exclude and reroll", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Exclude this result for this draw and reroll",
    })
    .click();
  await expect(result).toBeVisible({ timeout: 1500 });
  await expect(result).not.toHaveText(original);
  await expect(wheel).toHaveCSS("animation-name", "none");
  const label = await result.innerText();
  await page.reload();
  await page
    .getByRole("button", { name: "Continue match", exact: true })
    .click();
  await expect(result).toHaveText(label);
  await expect(wheel).toHaveCSS("animation-name", "none");
});

async function createMatch(page: Page) {
  await page.goto("");
  const navigation = page.getByRole("navigation", { name: "HORSE navigation" });
  await expect(
    navigation.getByRole("button", { name: "Main menu" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "New match", exact: true }).click();
  await expect(
    navigation.getByRole("button", { name: "Match setup" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByLabel("Red player").fill("Alice");
  await page.getByLabel("Blue player").fill("Bob");
  await page.getByLabel("Battlefield").fill("Sandbox");
  await page.getByRole("button", { name: "Create match" }).click();
  await expect(page.getByRole("heading", { name: "Sandbox" })).toBeVisible();
  await expect(
    navigation.getByRole("button", { name: "Current action" }),
  ).toHaveAttribute("aria-current", "page");
}

async function revealDraw(page: Page, wheel: "Warriors" | "Units" | "Wacky") {
  await expect(
    page.getByRole("heading", { name: `${wheel} wheel` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Spin wheel" }).click();
  const candidate = page.getByRole("heading", { level: 4 });
  await expect(candidate).toBeVisible();
  return (await candidate.innerText()).trim();
}

test("restores a Wacky boundary instruction before allowing placement", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const samples = [2000, 200, 0, 0];
    Object.defineProperty(crypto, "getRandomValues", {
      value(values: Uint32Array) {
        for (let i = 0; i < values.length; i++)
          values[i] = samples.shift() ?? 0;
        return values;
      },
    });
  });
  await createMatch(page);
  await page.getByLabel("Enable comeback and Wacky events").check();
  await page.getByRole("button", { name: "Alice places first" }).click();
  await acceptDraw(page, await revealDraw(page, "Warriors"));
  const wacky = await revealDraw(page, "Wacky");
  expect(wacky).toBe("Randomise the Line");
  await acceptDraw(page, wacky);
  await acceptDraw(page, await revealDraw(page, "Warriors"));
  const acknowledge = page.getByRole("button", {
    name: "Confirm line rotated",
  });
  await expect(acknowledge).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Saved matches", exact: true })
    .click();
  await page.getByRole("button", { name: savedMatchName }).click();
  await acknowledge.click();
  await expect(
    page.getByRole("heading", { name: "Red army placement" }),
  ).toBeVisible();
});

async function acceptDraw(page: Page, label: string) {
  await page.getByRole("button", { name: "Accept result" }).click();
  if (["Your Choice", "Opponent's Choice"].includes(label)) {
    await page
      .getByRole("combobox", { name: "Faction", exact: true })
      .selectOption("Ancient");
    await page.getByRole("button", { name: "Confirm faction" }).click();
  }
}

test("creates and reopens a saved match with both army owners", async ({
  page,
}) => {
  await createMatch(page);
  await page.reload();
  await page
    .getByRole("button", { name: "Saved matches", exact: true })
    .click();
  await page.getByRole("button", { name: savedMatchName }).click();
  await expect(
    page.getByRole("heading", { name: "Who places first?" }),
  ).toBeVisible();
  const red = page.getByRole("article").filter({ hasText: "Red army" });
  const blue = page.getByRole("article").filter({ hasText: "Blue army" });
  await expect(red.getByRole("heading", { name: "Alice" })).toBeVisible();
  await expect(blue.getByRole("heading", { name: "Bob" })).toBeVisible();
});

test("exports a pending candidate and imports it as a separate match", async ({
  page,
}) => {
  await createMatch(page);
  await page.getByRole("button", { name: "Alice places first" }).click();
  const candidate = await revealDraw(page, "Warriors");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export match" }).click();
  const download = await downloadEvent;
  const path = await download.path();
  expect(path).toBeTruthy();
  await page.getByRole("button", { name: "All matches" }).click();
  await page.getByText("Restore from backup", { exact: true }).click();
  await page.getByLabel("Import match file").setInputFiles(path!);
  await page.getByRole("button", { name: "Import match", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("already exists");
  await page.getByRole("button", { name: "Import as copy" }).click();
  await expect(
    page.getByRole("heading", { name: candidate, level: 4 }),
  ).toBeVisible();
  await acceptDraw(page, candidate);
  await page.getByRole("button", { name: "All matches" }).click();
  await expect(page.getByRole("button", { name: savedMatchName })).toHaveCount(
    2,
  );
});

test("deletes only the confirmed saved match and keeps the deletion after refresh", async ({
  page,
}) => {
  await createMatch(page);
  await page.getByRole("button", { name: "All matches" }).click();
  await page.getByRole("button", { name: "New match", exact: true }).click();
  await page.getByLabel("Red player").fill("Charlie");
  await page.getByLabel("Blue player").fill("Dana");
  await page.getByLabel("Battlefield").fill("Arena");
  await page.getByRole("button", { name: "Create match" }).click();
  await page.getByRole("button", { name: "All matches" }).click();
  await page.getByRole("button", { name: "Main menu", exact: true }).click();
  await page
    .getByRole("button", { name: "Continue match", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Arena", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "All matches" }).click();
  const deleteSandbox = page.getByRole("button", { name: "Delete Sandbox" });
  await deleteSandbox.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("button", { name: savedMatchName }),
  ).toBeVisible();
  await deleteSandbox.click();
  await page.getByRole("button", { name: "Delete match", exact: true }).click();
  await expect(deleteSandbox).toHaveCount(0);
  await page.reload();
  await page
    .getByRole("button", { name: "Saved matches", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Arena.*Charlie.*Dana/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: savedMatchName })).toHaveCount(
    0,
  );
});

test("resumes a revealed candidate and finishes an ordinary match with a clean rematch", async ({
  page,
}) => {
  await page.addInitScript(
    ({ callsKey, seed }) => {
      const stateKey = "horse-test-draw-state";
      Object.defineProperty(crypto, "getRandomValues", {
        value(values: Uint32Array) {
          let state = Number(sessionStorage.getItem(stateKey) ?? seed);
          let calls = Number(sessionStorage.getItem(callsKey) ?? 0);
          for (let position = 0; position < values.length; position++) {
            state = (Math.imul(1_664_525, state) + 1_013_904_223) >>> 0;
            values[position] = state;
            calls++;
          }
          sessionStorage.setItem(stateKey, String(state));
          sessionStorage.setItem(callsKey, String(calls));
          return values;
        },
      });
    },
    { callsKey: rngCallsKey, seed: 813 },
  );

  await createMatch(page);
  await page.getByRole("button", { name: "Alice places first" }).click();
  const openingCandidate = await revealDraw(page, "Warriors");
  const readsBeforeReload = await page.evaluate(
    (key) => sessionStorage.getItem(key),
    rngCallsKey,
  );
  expect(Number(readsBeforeReload)).toBeGreaterThan(0);

  await page.reload();
  await page
    .getByRole("button", { name: "Continue match", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: openingCandidate, level: 4 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Scoreboard", exact: true }).click();
  await expect(page.getByRole("button", { name: "Accept result" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("0 of 5 losses")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Back to match", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: openingCandidate, level: 4 }),
  ).toBeVisible();
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), rngCallsKey),
  ).toBe(readsBeforeReload);
  await acceptDraw(page, openingCandidate);

  const blue = page.getByRole("article").filter({ hasText: "Blue army" });
  let retainedAwardValue = 0;
  for (let round = 1; round <= 5; round++) {
    if (round > 1) await acceptDraw(page, await revealDraw(page, "Warriors"));
    await expect(
      page.getByRole("heading", { name: "Red army placement" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Spin wheel" })).toHaveCount(
      0,
    );
    if (round === 1) {
      await page.reload();
      await page
        .getByRole("button", { name: "Continue match", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Red army placement" }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Confirm red placement" }).click();
    await expect(page.getByText("Draw for Bob", { exact: true })).toBeVisible();
    await acceptDraw(page, await revealDraw(page, "Warriors"));

    let award: string | undefined;
    if (round > 1) {
      await expect(
        page.getByText("Draw for Bob", { exact: true }),
      ).toBeVisible();
      award = await revealDraw(page, "Units");
      const unit = catalogue.units.find(
        (entry) => entry.name === award && entry.units_wheel,
      );
      expect(unit, `unit reference for ${award}`).toBeDefined();
      retainedAwardValue += unit!.cost;
      await acceptDraw(page, award);
    }

    await expect(
      page.getByRole("heading", { name: "Blue army placement" }),
    ).toBeVisible();
    const paid = (2_500 * round).toLocaleString("en-US");
    const ceiling = (2_500 * round + retainedAwardValue).toLocaleString(
      "en-US",
    );
    const paidValue = page
      .getByText("Paid allowance", { exact: true })
      .locator("..");
    await expect(paidValue).toContainText(`${paid} PTS`);
    await expect(
      blue.getByText(`${ceiling} PTS`, { exact: true }),
    ).toBeVisible();
    if (award) {
      await expect(
        page.getByRole("heading", { name: "Required free units" }),
      ).toBeVisible();
      await expect(
        page.getByText(`1 × ${award}`, { exact: true }),
      ).toBeVisible();
    }
    if (round === 2)
      await page
        .getByLabel("Actual TABS total (optional)")
        .fill(String(3000 + retainedAwardValue));
    await page.getByRole("button", { name: "Confirm blue placement" }).click();
    if (round === 2)
      await expect(blue.getByText(/Reported in TABS/)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Required free units" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Both players ready" }).click();

    if (round === 1) {
      await page
        .getByRole("button", { name: "Restart inconclusive battle" })
        .click();
      await page.getByRole("button", { name: "Confirm restart" }).click();
      await expect(page.getByText(/Attempt 2/)).toBeVisible();
      await expect(blue.getByLabel("0 of 5 losses")).toBeVisible();
    }

    await page.getByRole("button", { name: /Red army wins.*Alice/ }).click();
    await page.getByRole("button", { name: "Confirm Alice as winner" }).click();
    await expect(blue.getByLabel(`${round} of 5 losses`)).toBeVisible();
    if (round < 5) {
      await expect(
        page.getByRole("heading", { name: `Alice wins Round ${round}` }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: `Start Round ${round + 1}` })
        .click();
    }
  }

  await expect(
    page.getByRole("heading", { name: "Alice wins", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Start Round 6" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Round history" }).click();
  const history = page.getByRole("region", { name: "Round history" });
  await expect(history.getByRole("listitem")).toHaveCount(5);
  await expect(history.getByRole("listitem").first()).toContainText(
    "Attempt 2",
  );
  await page.getByRole("button", { name: "Back to match" }).click();

  await page.getByRole("button", { name: "Rematch" }).click();
  await expect(
    page.getByRole("heading", { name: "Who places first?" }),
  ).toBeVisible();
  await expect(blue.getByLabel("0 of 5 losses")).toBeVisible();
  await page.getByRole("button", { name: "Round history" }).click();
  await expect(page.getByText("No scored rounds yet.")).toBeVisible();
  await page.getByRole("button", { name: "Back to match" }).click();
  await page.getByRole("button", { name: "Alice places first" }).click();
  await expect(blue.getByText("2,500 PTS", { exact: true })).toBeVisible();
  await page.getByText("Wheel entries and odds").click();
  await expect(page.getByText(openingCandidate, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "All matches" }).click();
  const saved = page.getByRole("button", { name: savedMatchName });
  await expect(saved).toHaveCount(2);
  await saved.first().click();
  await expect(
    page.getByRole("heading", { name: "Alice wins", exact: true }),
  ).toBeVisible();
});
