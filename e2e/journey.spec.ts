import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

const setupCode = /^SETUP_CODE=(.+)$/m.exec(readFileSync(".dev.vars", "utf8"))![1]!;
const shots = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
};

const middle = async (el: Locator) => {
  const box = (await el.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A finger on the glass: real touch events, so the browser decides itself whether a movement scrolls. */
const touch = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  let at = { x: 0, y: 0 };
  const send = (type: "touchStart" | "touchMove" | "touchEnd") => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [at] });
  return {
    down: async (point: { x: number; y: number }) => { at = point; await send("touchStart"); },
    move: async (to: { x: number; y: number }) => {
      const from = at;
      for (let i = 1; i <= 12; i++) {
        at = { x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 };
        await send("touchMove");
        await page.waitForTimeout(16);
      }
    },
    up: () => send("touchEnd"),
  };
};

/** A 2400 px PNG drawn in the page, to prove photos get shrunk and converted. */
const bigPhoto = async (page: Page) => Buffer.from(await page.evaluate(() => {
  const canvas = document.createElement("canvas");
  canvas.width = 2400;
  canvas.height = 1200;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 2400, 1200);
  g.fillStyle = "#1c2650";
  g.font = "160px sans-serif";
  g.fillText("4b)  3x + 5 = 20", 300, 640);
  return canvas.toDataURL("image/png").split(",")[1]!;
}), "base64");

test("from first passkey to one celebration", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });

  // Tutor sets up, signs out, and signs in again.
  await page.goto("/");
  await page.getByLabel("Einrichtungscode").fill(setupCode);
  await page.getByRole("button", { name: "Passkey anlegen" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(8);
  const recovery = await page.getByRole("listitem").first().innerText();
  await page.getByRole("button", { name: "Codes sind gesichert" }).click();
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.getByRole("button", { name: "Mit Passkey anmelden" }).click();
  await expect(page.getByText("Noch niemand da")).toBeVisible();

  // Tutor creates a student.
  await page.getByRole("button", { name: "Schüler anlegen" }).click();
  await page.getByLabel("Spitzname").fill("Fuchs");
  await page.getByLabel("Fächer").fill("Mathe, Physik");
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  const link = await page.getByTestId("link").innerText();
  const pin = await page.getByTestId("pin").innerText();
  await page.getByRole("button", { name: "Fertig" }).click();

  // Student opens the link on a phone.
  const phone = await browser.newContext({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, locale: "de-DE", timezoneId: "Europe/Berlin" });
  const student = await phone.newPage();
  student.on("pageerror", (e) => errors.push(e.message));
  await student.goto(link);
  await student.getByLabel(/PIN/).fill(pin === "000000" ? "111111" : "000000");
  await expect(student.getByRole("alert")).toHaveText("Die PIN stimmt nicht.");
  await shot(student, "pin");
  await student.getByLabel(/PIN/).fill(pin);
  await expect(student.getByRole("heading", { name: "Hallo Fuchs" })).toBeVisible();
  await expect(student.getByText("Deine erste Woche wartet")).toBeVisible();

  // The student picks a colour, which the tutor sees later.
  await student.getByRole("button", { name: "Aussehen" }).click();
  await student.getByText("Lila", { exact: true }).click();
  await expect(student.locator("html")).toHaveAttribute("data-theme", "lila");
  await shot(student, "look");
  await student.getByRole("button", { name: "Fertig" }).click();

  await student.getByLabel("Was sollen wir nächstes Mal machen?").fill("Aufgabe 4b verstehe ich nicht");
  await student.locator("input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await bigPhoto(student) });
  await expect(student.getByAltText("Ausgewähltes Foto 1")).toBeVisible();
  await student.getByRole("button", { name: "Abschicken" }).click();
  await expect(student.getByRole("heading", { name: "1 aktive Woche" })).toBeVisible();
  const size = await student.getByRole("button", { name: "Foto 1 vergrößern" }).locator("img")
    .evaluate(async (img: HTMLImageElement) => { await img.decode(); return img.naturalWidth; });
  expect(size).toBe(1600);

  await student.getByRole("button", { name: "Themen" }).click();
  // The blank card names its subject. What is written on it becomes an unsorted card beside it.
  const card = (name: string) => student.getByRole("application", { name });
  const blank = (subject: string) => student.getByLabel(`Neues Thema in ${subject}`);
  const unsorted = (subject: string) => student.getByRole("list").filter({ has: blank(subject) }).getByRole("application");
  await expect(student.getByRole("heading", { name: "Leg hier dein erstes Thema an" })).toBeVisible();
  await expect(unsorted("Mathe")).toHaveCount(0);
  await blank("Mathe").fill("Lineare Gleichungen");
  await student.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(student.getByRole("heading", { name: "Noch nicht einsortiert" })).toBeVisible();
  await expect(unsorted("Mathe")).toHaveText("Lineare Gleichungen");
  await expect(blank("Mathe")).toHaveValue("");
  // On a phone the student holds the card, and all three compartments come into reach without scrolling.
  const finger = await touch(student);
  await expect(card("Lineare Gleichungen").getByRole("button")).toHaveCount(0);
  await expect(student.getByText("Halt die Karte kurz fest und zieh sie in ein Fach.")).toBeVisible();
  await card("Lineare Gleichungen").scrollIntoViewIfNeeded();
  const scrolled = await student.evaluate(() => scrollY);
  await finger.down(await middle(card("Lineare Gleichungen")));
  for (const name of ["wackelig", "okay", "sitzt"]) await expect(student.getByText(name, { exact: true })).toBeInViewport({ ratio: 1 });
  await student.waitForTimeout(250);
  await finger.move(await middle(student.getByText("wackelig", { exact: true })));
  await shot(student, "phone-drag");
  await finger.up();
  await expect(student.getByRole("button", { name: "Lineare Gleichungen auf okay" })).toBeVisible();
  await expect(student.getByRole("heading", { name: "Alles einsortiert" })).toBeVisible();
  expect(await student.evaluate(() => scrollY)).toBe(scrolled);
  await expect(blank("Mathe")).toBeVisible();
  await student.getByRole("button", { name: "Start" }).click();
  await student.getByRole("button", { name: "Eintragen" }).click();
  const exam = student.getByRole("dialog");
  await exam.getByRole("button", { name: /^Datum/ }).click();
  await exam.getByRole("button", { name: "Nächster Monat" }).click();
  await exam.locator('[data-day$="-15"]').click();
  await student.getByLabel("Lineare Gleichungen").check();
  await student.getByRole("dialog").getByRole("button", { name: "Eintragen" }).click();
  await expect(student.getByRole("dialog")).toHaveCount(0);

  // On a laptop the student sorts new cards on Start: first by dragging.
  await student.setViewportSize({ width: 1180, height: 820 });
  await student.getByRole("button", { name: "Themen" }).click();
  for (const title of ["Zinsen", "Brüche kürzen", "Prozentrechnung", "Dreisatz"]) {
    await blank("Mathe").fill(title);
    await student.getByRole("button", { name: "Hinzufügen" }).click();
    await expect(student.getByText(title, { exact: true })).toBeVisible();
  }
  await student.getByRole("button", { name: "Start" }).click();
  const title = (name: string) => student.getByRole("heading", { name, exact: true });
  const compartment = (name: string) => student.getByRole("list", { name: "Deine Kartei" }).getByRole("listitem").filter({ hasText: name });
  const selected = () => student.evaluate(() => getSelection()!.toString());
  /** Pulls a card by its title and checks on the way that it stays under the pointer. */
  const drag = async (card: Locator, target: Locator | { x: number; y: number }) => {
    await card.hover(); // waits until it lies still, and may scroll, so everything is measured after it
    const from = await middle(card);
    const to = "x" in target ? target : await middle(target);
    await student.mouse.move(from.x, from.y);
    await student.mouse.down();
    await student.mouse.move(to.x, to.y, { steps: 12 });
    await student.waitForTimeout(250);
    const at = (await card.boundingBox())!;
    expect(to.x).toBeGreaterThan(at.x);
    expect(to.x).toBeLessThan(at.x + at.width);
    expect(to.y).toBeGreaterThan(at.y - 1);
    expect(to.y).toBeLessThan(at.y + at.height + 1);
    expect(await selected()).toBe("");
    await student.mouse.up();
  };
  // On a phone a finger does the same, and the page stays where it is.
  await student.setViewportSize({ width: 375, height: 740 });
  await student.evaluate(() => scrollTo(0, 0));
  await title("Zinsen").hover();
  await finger.down(await middle(title("Zinsen")));
  await finger.move(await middle(compartment("wackelig")));
  await finger.up();
  await expect(title("Brüche kürzen")).toBeVisible();
  await expect(compartment("wackelig")).toContainText("2 Karten");
  expect(await student.evaluate(() => scrollY)).toBe(0);
  await student.setViewportSize({ width: 1180, height: 820 });

  await title("Hallo Fuchs").dblclick();
  expect(await selected()).not.toBe("");
  await drag(title("Brüche kürzen"), compartment("okay"));
  await expect(title("Prozentrechnung")).toBeVisible();
  await expect(compartment("okay")).toContainText("1 Karte");
  expect(await selected()).toBe("");

  // Dropped beside the compartments, a card goes back to its place. Tapping a compartment does nothing.
  await title("Prozentrechnung").hover();
  const place = await middle(title("Prozentrechnung"));
  await drag(title("Prozentrechnung"), { x: 900, y: 120 });
  await expect.poll(() => middle(title("Prozentrechnung"))).toEqual(place);
  await compartment("sitzt").tap();
  await compartment("sitzt").click();
  await expect(compartment("sitzt")).toContainText("0 Karten");
  await expect(title("Prozentrechnung")).toBeVisible();

  // Digits in a field stay digits, and its text can be selected. On a focused card they sort it.
  const wish = student.getByLabel("Was sollen wir nächstes Mal machen?");
  await wish.click();
  await student.keyboard.type("Aufgabe 123");
  await expect(wish).toHaveValue("Aufgabe 123");
  await wish.dblclick({ position: { x: 30, y: 24 } });
  expect(await selected()).toContain("Aufgabe");
  await wish.fill("");
  await expect(title("Prozentrechnung")).toBeVisible();
  await expect(card("Prozentrechnung")).toHaveAccessibleDescription(/1 für wackelig, 2 für okay.* 3 für sitzt/);
  // A rating that is not saved brings the card back, says so, and keeps the focus on the card to sort next.
  const offline = async (key: string, name: string, next: Locator) => {
    let answer = () => {};
    const held = new Promise<void>((done) => { answer = done; });
    await student.route("**/rating", async (route) => { await held; await route.fulfill({ status: 500, json: {} }); });
    await card(name).press(key);
    await expect(next).toBeFocused();
    await expect(student.locator("body > [inert]")).toHaveCount(0); // the copy that drops into the compartment
    answer();
    await expect(student.getByText(`${name} wurde nicht gespeichert und liegt wieder am alten Platz.`)).toBeAttached();
    await expect(student.getByText(`${name} liegt jetzt bei`)).toHaveCount(0);
    await expect(card(name)).toBeFocused();
    await student.unroute("**/rating");
  };
  await offline("3", "Prozentrechnung", card("Dreisatz"));
  const saved = student.waitForResponse("**/rating");
  await card("Prozentrechnung").press("3");
  expect((await saved).ok()).toBe(true);
  await expect(compartment("sitzt")).toContainText("1 Karte");
  await expect(student.getByText("Prozentrechnung liegt jetzt bei sitzt.")).toBeAttached();
  await expect(card("Dreisatz")).toBeFocused();
  await offline("1", "Dreisatz", student.getByRole("button", { name: "Kartei ansehen" }));
  await student.keyboard.press("1");
  await expect(title("Alle Karten sind einsortiert")).toBeVisible();
  await expect(student.getByRole("button", { name: "Kartei ansehen" })).toBeFocused();

  // On Themen, swiping through a list on a phone scrolls and picks nothing up, however long it takes.
  await student.setViewportSize({ width: 375, height: 740 });
  await student.getByRole("button", { name: "Themen" }).click();
  await student.getByRole("button", { name: "Physik" }).click();
  for (const name of ["Kräfte", "Energie", "Optik", "Wärme"]) {
    await blank("Physik").fill(name);
    await student.getByRole("button", { name: "Hinzufügen" }).click();
    await expect(card(name)).toBeVisible();
  }
  const box = (name: string) => student.locator("section").filter({ has: student.getByRole("heading", { name, exact: false }) });
  await student.evaluate(() => scrollTo(0, 0));
  const start = await middle(card("Energie"));
  await finger.down(start);
  await finger.move({ x: start.x, y: start.y - 250 });
  await student.waitForTimeout(400);
  await expect(student.getByText("okay", { exact: true })).not.toBeInViewport();
  await finger.up();
  expect(await student.evaluate(() => scrollY)).toBeGreaterThan(100);
  await expect(unsorted("Physik")).toHaveCount(4);

  // A tablet does the same: a swipe scrolls, and a card held briefly can be pulled straight down.
  await student.setViewportSize({ width: 1180, height: 600 });
  await student.evaluate(() => scrollTo(0, 0));
  await expect(student.getByText("Halt die Karte kurz fest und zieh sie in ein Fach.")).toBeVisible();
  const held = await middle(card("Energie"));
  await finger.down(held);
  await finger.move({ x: held.x, y: held.y - 150 });
  await finger.up();
  expect(await student.evaluate(() => scrollY)).toBeGreaterThan(50);
  await expect(unsorted("Physik")).toHaveCount(4);
  await student.setViewportSize({ width: 1180, height: 820 });
  await student.evaluate(() => scrollTo(0, 0));
  const pulled = await middle(card("Energie"));
  await finger.down(pulled);
  await expect(card("Energie")).toHaveAttribute("data-dragging");
  await finger.move({ x: pulled.x, y: pulled.y + 60 });
  await expect(card("Energie")).toHaveAttribute("data-dragging");
  expect(await student.evaluate(() => scrollY)).toBe(0);
  await finger.move(pulled);
  await finger.up();
  await expect(unsorted("Physik")).toHaveCount(4);

  // On a laptop: dropping outside changes nothing, and no text is selected.
  await student.setViewportSize({ width: 1180, height: 820 });
  await drag(card("Kräfte"), { x: 20, y: 30 });
  await expect(unsorted("Physik")).toHaveCount(4);
  await drag(card("Kräfte"), box("sitzt"));
  await expect(box("sitzt").getByText("Kräfte")).toBeVisible();
  expect(await selected()).toBe("");

  // Keys sort the focused card and go on with the next unsorted one. After the last they stay with the card.
  await expect(card("Energie")).toHaveAccessibleDescription(/1 für wackelig, 2 für okay.* 3 für sitzt/);
  await card("Energie").focus();
  await student.keyboard.press("1");
  await expect(box("wackelig").getByText("Energie")).toBeVisible();
  await expect(student.getByText("Energie liegt jetzt bei wackelig.")).toBeAttached();
  await expect(card("Optik")).toBeFocused();
  const opticsSaved = student.waitForResponse((r) => r.url().endsWith("/rating") && r.request().postDataJSON().rating === 2);
  await student.keyboard.press("2");
  await expect(card("Wärme")).toBeFocused();
  expect((await opticsSaved).ok()).toBe(true);
  await offline("3", "Wärme", card("Wärme"));
  await expect(unsorted("Physik")).toHaveCount(1);
  await student.keyboard.press("3");
  await expect(box("sitzt").getByText("Wärme")).toBeVisible();
  await expect(card("Wärme")).toBeFocused();
  await expect(unsorted("Physik")).toHaveCount(0);
  await expect(blank("Physik")).toBeVisible();

  // Only the card itself listens, not a button on it. The arrows still move it.
  await student.keyboard.press("Tab");
  await expect(student.getByRole("button", { name: "Wärme auf okay" })).toBeFocused();
  await student.keyboard.press("1");
  await expect(box("sitzt").getByText("Wärme")).toBeVisible();
  await student.keyboard.press("Enter");
  await expect(box("okay").getByText("Wärme")).toBeVisible();
  await expect(card("Wärme")).toBeFocused();
  await student.getByRole("button", { name: "Start" }).click();

  // Tutor prepares, logs two lessons, and raises the rating.
  await page.reload();
  await expect(page.getByText("1 offener Wunsch")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Fuchs" })).toHaveAttribute("data-theme", "lila");
  await page.getByRole("link", { name: "Fuchs" }).click();
  await expect(page.getByText("Aufgabe 4b verstehe ich nicht")).toBeVisible();
  await shot(page, "tutor-prep");
  const log = async (rating: string, wish: boolean) => {
    await page.getByRole("link", { name: "Stunde eintragen" }).click();
    await page.getByLabel("Thema 1", { exact: true }).fill("Lineare Gleichungen");
    await page.getByRole("group", { name: "Einschätzung für Thema 1" }).getByText(rating, { exact: true }).click();
    if (wish) await page.getByLabel("Aufgabe 4b verstehe ich nicht").check();
    await page.getByLabel(/Zusammenfassung/).fill("Umformen geübt: $3x + 5 = 20$");
    await page.getByLabel(/Private Notizen/).fill("Nur für mich");
    await shot(page, "tutor-lesson");
    await page.getByRole("button", { name: "Stunde speichern" }).click();
    await expect(page.getByRole("heading", { name: "Fuchs" })).toBeVisible();
  };
  // Date and time are tapped, and the whole card on the overview opens the student.
  await page.getByRole("link", { name: "Stunde eintragen" }).click();
  await page.getByRole("button", { name: /^Uhrzeit/ }).click();
  await page.getByRole("group", { name: "Stunde", exact: true }).getByRole("button", { name: "16" }).click();
  await page.getByRole("button", { name: ":30" }).click();
  await expect(page.getByRole("button", { name: /^Uhrzeit/ })).toContainText("16:30 Uhr");
  await page.getByRole("link", { name: "Nachhilfe", exact: true }).click();
  await page.getByRole("listitem").filter({ hasText: "Fuchs" }).getByText("Nächste Stunde").click({ force: true });
  await expect(page.getByRole("heading", { name: "Fuchs" })).toBeVisible();
  await log("wackelig", true);
  await log("sitzt", false);

  // A known topic shows its rating. Typing on past its name must not carry that over to the new one.
  await page.getByRole("link", { name: "Stunde eintragen" }).click();
  const rated = page.getByRole("group", { name: "Einschätzung für Thema 1" });
  await page.getByLabel("Thema 1", { exact: true }).fill("Lineare Gleichungen");
  await expect(rated.getByRole("radio", { name: "sitzt" })).toBeChecked();
  await page.getByLabel("Thema 1", { exact: true }).fill("Lineare Gleichungen mit Brüchen");
  await expect(rated.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Abbrechen" }).click();
  await page.getByRole("link", { name: "Nachhilfe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Übersicht" })).toBeVisible();
  await page.getByRole("switch", { name: "Bezahlt" }).click();
  await expect(page.getByRole("switch", { name: "Bezahlt" })).toBeChecked();

  // Student sees the celebration exactly once.
  await student.reload();
  await expect(student.getByRole("dialog", { name: "Das sitzt!" })).toBeVisible();
  await student.waitForTimeout(700);
  if (shots) await student.screenshot({ path: `${shots}/celebration.png` });
  await student.getByRole("button", { name: "Weiter" }).click();
  await expect(student.getByRole("dialog")).toHaveCount(0);
  await student.reload();
  await expect(student.getByRole("heading", { name: "Hallo Fuchs" })).toBeVisible();
  await expect(student.getByRole("dialog")).toHaveCount(0);
  await student.getByRole("button", { name: "Stunden" }).click();
  await expect(student.locator(".katex").first()).toBeVisible();
  await expect(student.getByText("Nur für mich")).toHaveCount(0);
  await shot(student, "student-lessons");

  // On a laptop, neighbouring boxes on Start begin at the same height, and so do their headings.
  await student.setViewportSize({ width: 1180, height: 820 });
  await student.getByRole("button", { name: "Start", exact: true }).click();
  for (const [left, right] of [
    [student.getByRole("application"), student.getByRole("list", { name: "Deine Kartei" }).getByRole("listitem").first()],
    [student.getByRole("heading", { name: "Was sollen wir nächstes Mal machen?" }), student.getByRole("heading", { name: "Arbeiten und Tests" })],
    [student.locator("form").filter({ has: wish }), student.getByRole("listitem").filter({ has: student.getByRole("button", { name: /^Termin löschen/ }) })],
  ] as const) {
    await expect(async () => {
      const [a, b] = [(await left.boundingBox())!, (await right.boundingBox())!];
      expect(b.x).toBeGreaterThanOrEqual(a.x + a.width);
      expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    }).toPass({ timeout: 3000 });
  }

  // Light or dark is chosen per device and survives a reload.
  for (const [label, mode] of [["Dunkel", "dark"], ["Hell", "light"]] as const) {
    await student.getByRole("button", { name: "Aussehen" }).click();
    await student.getByText(label, { exact: true }).click();
    await student.getByRole("button", { name: "Fertig" }).click();
    await student.reload();
    await expect(student.locator("html")).toHaveAttribute("data-mode", mode);
    await expect(student.locator("html")).toHaveAttribute("data-theme", "lila");
    for (const [format, width, height] of [["quer", 1180, 820], ["hoch", 820, 1180]] as const) {
      await student.setViewportSize({ width, height });
      for (const tab of ["Start", "Themen", "Stunden"]) {
        await student.getByRole("button", { name: tab, exact: true }).click();
        if (shots) await student.waitForTimeout(500);
        await shot(student, `student-${mode}-${format}-${tab}`);
      }
    }
  }

  // Long names and empty pages fit the smallest phones, with reduced motion.
  const long = "Donaudampfschifffahrtskapitaenspatentamt";
  await page.getByRole("button", { name: "Schüler anlegen" }).click();
  await page.getByLabel("Spitzname").fill(long);
  await page.getByLabel("Fächer").fill(long);
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  const longLink = await page.getByTestId("link").innerText();
  const longPin = await page.getByTestId("pin").innerText();
  await page.getByRole("button", { name: "Fertig" }).click();
  const small = await browser.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce", locale: "de-DE" });
  const tiny = await small.newPage();
  const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await tiny.goto(longLink);
  await tiny.getByLabel(/PIN/).fill(longPin);
  for (const tab of ["Start", "Themen", "Stunden"]) {
    await tiny.getByRole("button", { name: tab, exact: true }).click();
    await fits(tiny);
    await shot(tiny, `long-${tab}`);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await fits(page);
  await shot(page, "tutor-overview-small");
  await page.getByRole("link", { name: long }).click();
  // The tutor keeps the plain form at the end of each subject's list.
  await page.getByRole("button", { name: "Themen", exact: true }).click();
  await page.getByLabel("Neues Thema", { exact: true }).fill(long);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByLabel("Neues Thema", { exact: true })).toHaveValue("");
  await expect(page.getByRole("listitem").filter({ hasText: long })).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Zugang", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Zugang und Einstellungen" })).toBeVisible();
  await fits(page);
  await page.getByRole("link", { name: "Stunde eintragen" }).click();
  await expect(page.getByRole("button", { name: "Stunde speichern" })).toBeVisible();
  await fits(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("link", { name: "Nachhilfe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Übersicht" })).toBeVisible();
  await shot(page, "tutor-overview");
  await page.getByRole("switch", { name: "Dunkles Design" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await shot(page, "tutor-overview-dark");

  // Recovery codes work once.
  await page.getByRole("button", { name: "Abmelden" }).click();
  for (const works of [true, false]) {
    await page.getByText("Passkey verloren?").click();
    await page.getByLabel(/Wiederherstellungscode/).fill(recovery);
    await page.getByRole("button", { name: "Mit Code anmelden" }).click();
    if (works) await page.getByRole("button", { name: "Abmelden" }).click();
    else await expect(page.getByText("ungültig oder schon benutzt")).toBeVisible();
  }
  expect(errors).toEqual([]);
});
