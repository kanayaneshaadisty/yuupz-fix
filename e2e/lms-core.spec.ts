import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

import {
  BASE_URL,
  CORE_ROLE_FIXTURES,
  FOUNDATION_ROLE_FIXTURES,
  demoFullNameFor,
  demoIdentifierFor,
  signInAsRole,
  uniqueE2eLabel,
} from "./helpers";

const ASSIGNMENT_TITLE = "Proyek Penerapan Pemrograman Web";
const SUBMISSION_TEXT =
  "Saya menjelaskan tujuan, membandingkan dua pendekatan, dan memeriksa kembali hasil penerapan.";

test("public home contains five sections and works at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector('[data-motion="ready"]') !== null);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main > section")).toHaveCount(5);
  await expect(page.getByRole("link", { name: "Yuupz LMS, beranda" })).toHaveCount(2);
  for (const section of ["home", "fitur", "alur", "akses", "masuk"]) {
    await expect(page.locator(`#${section}`)).toHaveCount(1);
  }
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Lihat alur tugas" }).click();
  await expect(page).toHaveURL(/#alur$/);
  const learningTabs = page
    .getByRole("tablist", { name: "Tahapan alur belajar" })
    .getByRole("tab");
  await expect(learningTabs).toHaveCount(6);
  await learningTabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(learningTabs.nth(1)).toBeFocused();
  await expect(learningTabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#learning-step-panel")).toContainText("Guru membagikan kegiatan");
  await page.keyboard.press("ArrowRight");
  await expect(learningTabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#learning-step-panel")).toContainText("Siswa mengirim tugas");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("link", { name: "Masuk ke ruang belajar" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Masuk ke Yuupz LMS" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  await expect(page.locator('[data-motion="ready"]')).toHaveCount(0);
  const reveal = page.locator("[data-reveal]").first();
  await expect(reveal).toHaveCSS("opacity", "1");
  const transitionMs = await reveal.evaluate((element) => {
    const duration = getComputedStyle(element).transitionDuration.split(",")[0]?.trim() ?? "0s";
    const value = Number.parseFloat(duration);
    return duration.endsWith("ms") ? value : value * 1000;
  });
  expect(transitionMs).toBeLessThanOrEqual(0.01);
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await expect(page.getByRole("button", { name: "Tutup navigasi" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await page.getByRole("link", { name: "Akun sekolah", exact: true }).click();
  await expect(page).toHaveURL(/#akses$/);
  await expect(page.getByRole("button", { name: "Buka navigasi" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("link", { name: "Masuk ke ruang belajar" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("login stays clear and usable from mobile through desktop", async ({ page }, testInfo) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Masuk ke Yuupz LMS" })).toBeVisible();
  await expect(page.getByText("Yuupz", { exact: true })).toBeVisible();
  const loginCard = page.locator('section[aria-labelledby="login-title"]');
  const brandPanel = page.locator("main aside");
  const backLink = page.getByRole("link", { name: "Kembali ke beranda" });
  await expect(backLink).toHaveCount(1);
  await expect(loginCard.getByRole("link", { name: "Kembali ke beranda" })).toHaveCount(0);
  await expect(
    brandPanel.getByRole("heading", { name: "Belajar lebih terarah" }),
  ).toBeVisible();
  await expect(backLink).toHaveAttribute("href", "/");
  await expect(page.getByLabel("NIS, NIP, atau username")).toBeVisible();
  await expect(page.getByLabel("Kata sandi", { exact: true })).toBeVisible();

  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const viewport = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(viewport.scrollWidth, `login at ${width}px`).toBeLessThanOrEqual(
      viewport.clientWidth,
    );
    await expect(page.getByRole("heading", { name: "Masuk ke Yuupz LMS" })).toBeVisible();
    const backLinkPosition = await brandPanel.evaluate((panel) => {
      const link = panel.querySelector<HTMLAnchorElement>('a[href="/"]');
      const block = panel.querySelector<HTMLElement>(":scope > div");
      const logo = block?.firstElementChild;
      const eyebrow = block?.querySelector<HTMLElement>(":scope > div > p");
      const caption = block?.querySelector<HTMLElement>(":scope > p");
      if (!link || !block || !logo) return null;
      const linkBox = link.getBoundingClientRect();
      const logoBox = logo.getBoundingClientRect();
      const blockBox = block.getBoundingClientRect();
      const eyebrowBox = eyebrow?.getBoundingClientRect();
      const captionBox = caption?.getBoundingClientRect();
      const formCardBox = document
        .querySelector('section[aria-labelledby="login-title"]')
        ?.getBoundingClientRect();
      const desktop = matchMedia("(min-width: 56rem)").matches;
      return {
        linkBeforeLogo: linkBox.bottom <= logoBox.top,
        alignedToLogo: Math.abs(linkBox.left - logoBox.left) < 1,
        touchHeight: linkBox.height,
        firstChild: link === panel.firstElementChild,
        brandGap:
          desktop && eyebrowBox
            ? eyebrowBox.top - logoBox.bottom
            : captionBox
              ? captionBox.top - logoBox.bottom
              : null,
        brandBlockCenteredInColumn:
          !desktop ||
          !formCardBox ||
          Math.abs(
            (blockBox.top + blockBox.bottom) / 2 - (formCardBox.top + formCardBox.bottom) / 2,
          ) < 36,
      };
    });
    expect(backLinkPosition).not.toBeNull();
    expect(backLinkPosition?.firstChild).toBe(true);
    expect(backLinkPosition?.linkBeforeLogo).toBe(true);
    expect(backLinkPosition?.alignedToLogo).toBe(true);
    expect(backLinkPosition?.touchHeight).toBeGreaterThanOrEqual(44);
    expect(backLinkPosition?.brandBlockCenteredInColumn).toBe(true);
    if (width >= 896) {
      expect(backLinkPosition?.brandGap).toBeGreaterThanOrEqual(24);
      expect(backLinkPosition?.brandGap).toBeLessThanOrEqual(40);
    } else {
      expect(backLinkPosition?.brandGap).toBeLessThanOrEqual(12);
    }

    if (width === 390 || width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath(`login-${width}.png`),
        fullPage: true,
        style: "nextjs-portal { display: none !important; }",
      });
    }
  }

  const iconLink = page.locator('head link[rel="icon"]');
  await expect(iconLink).toHaveCount(1);
  const iconHref = await iconLink.getAttribute("href");
  expect(iconHref).toBeTruthy();
  const iconResponse = await page.request.get(new URL(iconHref!, BASE_URL).toString());
  expect(iconResponse.status()).toBe(200);
  expect(iconResponse.headers()["content-type"]).toContain("image/svg+xml");
  expect(await iconResponse.text()).toContain("#0B4FCA");

  const identifier = page.getByLabel("NIS, NIP, atau username");
  const password = page.getByLabel("Kata sandi", { exact: true });
  const submitButton = page.locator('form button[type="submit"]');
  await page.keyboard.press("Tab");
  await expect(backLink).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(identifier).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await submitButton.click();
  await expect(page.getByText("Masukkan NIS, NIP, atau username.")).toBeVisible();
  await expect(page.getByText("Masukkan kata sandi.")).toBeVisible();

  await identifier.fill(`e2e-invalid-${Date.now()}`);
  await password.fill("invalid-demo-password");
  await expect(
    page.locator('form button[type="button"][aria-controls="password"]'),
  ).toHaveCount(1);
  const submitGroupCentered = await submitButton.evaluate((button) => {
    const label = button.querySelector("span");
    const icon = button.querySelector("svg");
    if (!label || !icon) return false;
    const buttonBox = button.getBoundingClientRect();
    const labelBox = label.getBoundingClientRect();
    const iconBox = icon.getBoundingClientRect();
    const groupCenter = (labelBox.left + iconBox.right) / 2;
    return Math.abs(groupCenter - (buttonBox.left + buttonBox.right) / 2) < 1;
  });
  expect(submitGroupCentered).toBe(true);
  await page.getByRole("button", { name: "Tampilkan kata sandi" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("invalid-demo-password");
  await page.getByRole("button", { name: "Sembunyikan kata sandi" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveAttribute("autocomplete", "current-password");

  let requestStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    requestStarted = resolve;
  });
  let releaseRequest!: () => void;
  const responseGate = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  const authRoute = "**/api/auth/sign-in/username";
  await page.route(authRoute, async (route) => {
    requestStarted();
    await responseGate;
    await route.continue();
  });
  const submitAttempt = password.press("Enter");
  await started;
  await expect(submitButton).toBeDisabled();
  await expect(submitButton).toContainText("Memeriksa akun");
  releaseRequest();
  await submitAttempt;
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute(authRoute);

  await signInAsRole(page, "admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("learning calendar keeps one navigation and blue agenda states", async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await signInAsRole(page, "student");
  const fixtureDates = await page.evaluate(() => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    if (!year || !month) throw new Error("Could not resolve the local test month.");
    return [3, 8, 13].map((day) => `${year}-${month}-${String(day).padStart(2, "0")}`);
  });
  await page.route("**/api/learning/calendar?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Fixture kalender.",
        data: fixtureDates.map((date, index) => ({
          id: `calendar-fixture-${index + 1}`,
          kind: index === 1 ? "announcement" : "assignment_due",
          title: `Agenda ${index + 1}`,
          course_name: "Kelas demo",
          starts_at: `${date}T09:00:00+07:00`,
          href: "/announcements",
        })),
      }),
    }),
  );

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/learning-calendar");
    await expect(page.getByRole("heading", { name: "Kalender belajar" })).toBeVisible();
    const calendarPanel = page
      .locator("main section")
      .filter({ hasText: "Ada agenda pada tanggal ini" });
    const internalNavigation = calendarPanel.locator("nav");
    await expect(internalNavigation).toBeHidden();
    const previousMonth = calendarPanel.getByRole("button", { name: "Bulan sebelumnya" });
    const nextMonth = calendarPanel.getByRole("button", { name: "Bulan berikutnya" });
    await expect(previousMonth).toBeVisible();
    await expect(nextMonth).toBeVisible();

    const monthHeading = calendarPanel.locator("h2");
    const initialMonth = await monthHeading.innerText();
    await nextMonth.click();
    await expect(monthHeading).not.toHaveText(initialMonth);
    await previousMonth.click();
    await expect(monthHeading).toHaveText(initialMonth);

    const dayButton = (date: string) => {
      const day = Number(date.slice(-2));
      const year = date.slice(0, 4);
      return calendarPanel.getByRole("button", {
        name: new RegExp(`\\b${day}\\b.*${year}`),
      });
    };
    const dayThree = dayButton(fixtureDates[0]!);
    const dayEight = dayButton(fixtureDates[1]!);
    const dayThirteen = dayButton(fixtureDates[2]!);
    await expect(dayThree).toHaveCount(1);
    await expect(dayEight).toHaveCount(1);
    await expect(dayThirteen).toHaveCount(1);

    const palette = await page.evaluate(() => {
      const primary = document.createElement("span");
      const secondary = document.createElement("span");
      const primaryText = document.createElement("span");
      primary.className = "bg-primary";
      secondary.className = "bg-secondary";
      primaryText.className = "text-primary";
      document.body.append(primary, secondary, primaryText);
      const values = {
        primary: getComputedStyle(primary).backgroundColor,
        secondary: getComputedStyle(secondary).backgroundColor,
        primaryText: getComputedStyle(primaryText).color,
      };
      primary.remove();
      secondary.remove();
      primaryText.remove();
      return values;
    });
    const primaryChannels = palette.primary.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    expect(primaryChannels.length).toBeGreaterThanOrEqual(3);
    expect(primaryChannels[2]).toBeGreaterThan(primaryChannels[1]!);

    const todayButton = calendarPanel.getByRole("button", { name: /Today/ });
    const todayColor = await todayButton.evaluate(
      (button) => getComputedStyle(button.parentElement!).color,
    );
    expect(todayColor).toBe(palette.primaryText);

    await dayThirteen.click();
    await expect(page.getByText("Agenda 3")).toBeVisible();
    await expect(dayThirteen).toHaveJSProperty("disabled", false);
    expect(
      await dayThirteen.evaluate((button) =>
        button.closest('[aria-selected="true"]')?.textContent?.trim(),
      ),
    ).toBe("13");
    await expect(
      page.getByRole("heading", { name: "Agenda harian" }).locator(".."),
    ).toContainText("13");
    await page.mouse.move(0, 0);
    await expect
      .poll(() => dayThirteen.evaluate((button) => getComputedStyle(button).backgroundColor))
      .toBe(palette.primary);
    const selectedBackground = await dayThirteen.evaluate(
      (button) => getComputedStyle(button).backgroundColor,
    );
    expect(selectedBackground).toBe(palette.primary);

    const markerColor = await dayThirteen.evaluate(
      (button) => getComputedStyle(button, "::after").backgroundColor,
    );
    expect(markerColor).toBe(palette.primary);
    const legendColor = await calendarPanel
      .locator(".size-2.rounded-full")
      .evaluate((dot) => getComputedStyle(dot).backgroundColor);
    expect(legendColor).toBe(palette.primary);

    await dayEight.hover();
    await expect
      .poll(() => dayEight.evaluate((button) => getComputedStyle(button).backgroundColor))
      .toBe(palette.secondary);
    const hoverBackground = await dayEight.evaluate(
      (button) => getComputedStyle(button).backgroundColor,
    );
    expect(hoverBackground).toBe(palette.secondary);
    expect(hoverBackground).not.toBe(palette.primary);

    await dayEight.focus();
    await page.keyboard.press("ArrowRight");
    await expect(dayButton(`${fixtureDates[1]!.slice(0, 8)}09`)).toBeFocused();
    await page.keyboard.press("Enter");
    expect(
      await dayButton(`${fixtureDates[1]!.slice(0, 8)}09`).evaluate((button) =>
        button.closest('[aria-selected="true"]')?.textContent?.trim(),
      ),
    ).toBe("9");

    const overflow = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(overflow.scrollWidth, `calendar at ${width}px`).toBeLessThanOrEqual(overflow.width);
    if (width === 390 || width === 1280) {
      await page.screenshot({
        path: testInfo.outputPath(`calendar-${width}.png`),
        fullPage: true,
        style: "nextjs-portal { display: none !important; }",
      });
    }
  }
  expect(pageErrors).toEqual([]);
});

test("the three roles receive scoped dashboard, teaching, and academic access", async ({
  browser,
}, testInfo) => {
  for (const fixture of CORE_ROLE_FIXTURES) {
    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await context.newPage();
      await signInAsRole(page, fixture.role);
      await expect(page.getByRole("link", { name: "Yuupz", exact: true })).toBeVisible();
      const dashboardTitle = {
        admin: "Halo, Admin",
        teacher: "Guru",
        student: `Halo, ${demoFullNameFor("student")}`,
      }[fixture.role];
      for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/dashboard");
        await expect(
          page.getByRole("heading", { name: dashboardTitle, exact: true }),
        ).toBeVisible();
        await expect(
          fixture.role === "admin"
            ? page.getByRole("region", { name: "Rekap nilai lintas kelas" })
            : fixture.role === "teacher"
              ? page.getByRole("region", { name: "Ringkasan Mengajar" })
              : page.getByRole("region", { name: "Ringkasan Akademik" }),
        ).toBeVisible();
        const viewport = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        expect(
          viewport.scrollWidth,
          `${fixture.role} dashboard at ${width}px`,
        ).toBeLessThanOrEqual(viewport.clientWidth);

        if (width === 390) {
          await page.emulateMedia({ reducedMotion: "reduce" });
          const menuButton = page.getByRole("button", { name: "Buka navigasi" });
          await menuButton.click();
          const dialog = page.getByRole("dialog");
          await expect(dialog).toBeVisible();
          const transitionProperty = await dialog.evaluate(
            (element) => getComputedStyle(element).transitionProperty,
          );
          expect(transitionProperty).toBe("none");
          const mobileSignOut = dialog.getByRole("button", { name: "Keluar" });
          await expect(mobileSignOut).toBeVisible();
          const mobileSignOutLayout = await mobileSignOut.evaluate((button) => {
            const buttonBox = button.getBoundingClientRect();
            const wrapperBox = button.parentElement!.getBoundingClientRect();
            const actualColor = getComputedStyle(button).color;
            const iconColor = getComputedStyle(button.querySelector("svg")!).color;
            const probe = document.createElement("span");
            probe.className = "text-destructive";
            document.body.append(probe);
            const destructiveColor = getComputedStyle(probe).color;
            probe.remove();
            return {
              centerDelta: Math.abs(
                (buttonBox.left + buttonBox.right) / 2 -
                  (wrapperBox.left + wrapperBox.right) / 2,
              ),
              height: buttonBox.height,
              destructiveColor:
                actualColor === destructiveColor && iconColor === destructiveColor,
            };
          });
          expect(mobileSignOutLayout.centerDelta).toBeLessThan(1);
          expect(mobileSignOutLayout.height).toBeGreaterThanOrEqual(44);
          expect(mobileSignOutLayout.destructiveColor).toBe(true);
          let signOutReachedByKeyboard = false;
          for (let index = 0; index < 32; index += 1) {
            if (await mobileSignOut.evaluate((button) => document.activeElement === button)) {
              signOutReachedByKeyboard = true;
              break;
            }
            await page.keyboard.press("Tab");
          }
          expect(signOutReachedByKeyboard).toBe(true);
          await expect(mobileSignOut).toBeFocused();
          expect(
            await mobileSignOut.evaluate((button) => button.matches(":focus-visible")),
          ).toBe(true);
          const focusTint = await mobileSignOut.evaluate((button) => {
            const probe = document.createElement("span");
            probe.className = "bg-destructive/10";
            document.body.append(probe);
            const expected = getComputedStyle(probe).backgroundColor;
            const actual = getComputedStyle(button).backgroundColor;
            probe.remove();
            return {
              actual,
              expected,
              focusVisible: button.matches(":focus-visible"),
              buttonClasses: button.className,
            };
          });
          await expect
            .poll(() =>
              mobileSignOut.evaluate((button) => getComputedStyle(button).backgroundColor),
            )
            .toBe(focusTint.expected);
          await page.keyboard.press("Escape");
          await expect(dialog).not.toBeVisible();
          await expect(menuButton).toBeFocused();
          await page.emulateMedia({ reducedMotion: "no-preference" });
        }
        if (
          width === 390 ||
          width === 1440 ||
          (fixture.role === "admin" && (width === 1024 || width === 1280))
        ) {
          await page.screenshot({
            path: testInfo.outputPath(`${fixture.role}-${width}.png`),
            fullPage: true,
            style: "nextjs-portal { display: none !important; }",
          });
        }
      }
      const desktopSignOut = page.getByRole("button", { name: "Keluar" });
      const desktopSignOutLayout = await desktopSignOut.evaluate((button) => {
        const buttonBox = button.getBoundingClientRect();
        const wrapperBox = button.parentElement!.getBoundingClientRect();
        const actualColor = getComputedStyle(button).color;
        const iconColor = getComputedStyle(button.querySelector("svg")!).color;
        const probe = document.createElement("span");
        probe.className = "text-destructive";
        document.body.append(probe);
        const destructiveColor = getComputedStyle(probe).color;
        probe.remove();
        return {
          centerDelta: Math.abs(
            (buttonBox.left + buttonBox.right) / 2 - (wrapperBox.left + wrapperBox.right) / 2,
          ),
          height: buttonBox.height,
          destructiveColor: actualColor === destructiveColor && iconColor === destructiveColor,
        };
      });
      expect(desktopSignOutLayout.centerDelta).toBeLessThan(1);
      expect(desktopSignOutLayout.height).toBeGreaterThanOrEqual(44);
      expect(desktopSignOutLayout.destructiveColor).toBe(true);
      await desktopSignOut.hover();
      const hoverTint = await desktopSignOut.evaluate(() => {
        const probe = document.createElement("span");
        probe.className = "bg-destructive/10";
        document.body.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return expected;
      });
      await expect
        .poll(() =>
          desktopSignOut.evaluate((button) => getComputedStyle(button).backgroundColor),
        )
        .toBe(hoverTint);
      expect((await context.request.get("/api/analytics/dashboard")).status()).toBe(200);
      const userStatus = (await context.request.get("/api/users")).status();
      expect(userStatus, `${fixture.role} user directory`).toBe(
        fixture.role === "admin" ? 200 : 403,
      );
      const academicStatus = (await context.request.get("/api/academic-years")).status();
      expect(academicStatus, `${fixture.role} academic structure`).toBe(
        fixture.role === "student" ? 403 : 200,
      );
      const workbookStatus = (
        await context.request.get("/api/learning/workbooks/template")
      ).status();
      expect(workbookStatus, `${fixture.role} workbook`).toBe(
        fixture.role === "teacher" ? 200 : 403,
      );
      const practiceStatus = (await context.request.get("/api/practice-quizzes")).status();
      expect(practiceStatus, `${fixture.role} practice quizzes`).toBe(
        fixture.role === "admin" ? 403 : 200,
      );
      await desktopSignOut.click();
      await expect(page).toHaveURL(/\/login$/);
      expect((await context.request.get("/api/analytics/dashboard")).status()).toBe(401);
    } finally {
      await context.close();
    }
  }

  const removedRoutesContext = await browser.newContext({ baseURL: BASE_URL });
  try {
    for (const path of [
      "/api/exams",
      "/api/questions",
      "/api/results",
      "/api/audit-logs",
      "/api/governance/overview",
    ]) {
      expect(
        (await removedRoutesContext.request.get(path)).status(),
        `${path} should not be routed`,
      ).toBe(404);
    }
  } finally {
    await removedRoutesContext.close();
  }
});

test("administrator manages two classes, reviews aggregate grades, and course access stays scoped", async ({
  browser,
}) => {
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const adminPage = await adminContext.newPage();
  try {
    await signInAsRole(adminPage, "admin");
    const years = await (await adminContext.request.get("/api/academic-years")).json();
    const subjects = await (await adminContext.request.get("/api/subjects")).json();
    const teachers = await (
      await adminContext.request.get("/api/users?role=teacher&per_page=100")
    ).json();
    const students = await (
      await adminContext.request.get("/api/users?role=student&per_page=100")
    ).json();
    const yearId = years.data[0]?.id as string | undefined;
    const subjectId = subjects.data[0]?.id as string | undefined;
    const teacherId = (teachers.data as { id: string; identifier: string }[]).find(
      (teacher) => teacher.identifier === demoIdentifierFor("teacher"),
    )?.id;
    const studentId = (students.data as { id: string; identifier: string }[]).find(
      (student) => student.identifier === demoIdentifierFor("student"),
    )?.id;
    expect(yearId).toBeTruthy();
    expect(subjectId).toBeTruthy();
    expect(teacherId).toBeTruthy();
    expect(studentId).toBeTruthy();

    const stamp = randomUUID().replaceAll("-", "").slice(0, 10);
    const className = `XII E2E ${stamp}`;
    const classResponse = await adminContext.request.post("/api/class-groups", {
      headers: { Origin: BASE_URL },
      data: { academic_year_id: yearId, name: className, grade_level: 12 },
    });
    const classResult = await classResponse.json();
    expect(classResponse.status(), JSON.stringify(classResult)).toBe(201);
    const classId = classResult.data.id as string;
    const courseResponse = await adminContext.request.post("/api/courses", {
      headers: { Origin: BASE_URL },
      data: {
        academic_year_id: yearId,
        class_group_id: classId,
        subject_id: subjectId,
        name: `Course ${stamp}`,
      },
    });
    const courseResult = await courseResponse.json();
    expect(courseResponse.status(), JSON.stringify(courseResult)).toBe(201);
    const courseId = courseResult.data.id as string;
    expect(
      (
        await adminContext.request.put(`/api/courses/${courseId}/teachers`, {
          headers: { Origin: BASE_URL },
          data: { user_ids: [teacherId] },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await adminContext.request.put(`/api/courses/${courseId}/students`, {
          headers: { Origin: BASE_URL },
          data: { user_ids: [studentId] },
        })
      ).status(),
    ).toBe(200);

    const isolatedClassName = `XI E2E ${stamp}`;
    const isolatedClassResponse = await adminContext.request.post("/api/class-groups", {
      headers: { Origin: BASE_URL },
      data: { academic_year_id: yearId, name: isolatedClassName, grade_level: 11 },
    });
    expect(isolatedClassResponse.status()).toBe(201);
    const isolatedClassId = (await isolatedClassResponse.json()).data.id as string;
    const isolatedSubjectResponse = await adminContext.request.post("/api/subjects", {
      headers: { Origin: BASE_URL },
      data: { code: `E2E_${stamp}`, name: `Mata Pelajaran Uji ${stamp}` },
    });
    expect(isolatedSubjectResponse.status()).toBe(201);
    const isolatedSubjectId = (await isolatedSubjectResponse.json()).data.id as string;
    const isolatedCourseResponse = await adminContext.request.post("/api/courses", {
      headers: { Origin: BASE_URL },
      data: {
        academic_year_id: yearId,
        class_group_id: isolatedClassId,
        subject_id: isolatedSubjectId,
        name: `Course Terisolasi ${stamp}`,
      },
    });
    expect(isolatedCourseResponse.status()).toBe(201);
    const isolatedCourseId = (await isolatedCourseResponse.json()).data.id as string;

    await signInAsRole(
      teacherContext.pages()[0] ?? (await teacherContext.newPage()),
      "teacher",
    );
    const assignmentResponse = await teacherContext.request.post("/api/assignments", {
      headers: { Origin: BASE_URL },
      data: {
        course_id: courseId,
        title: `Tugas nilai nol ${stamp}`,
        instructions: "Kumpulkan jawaban singkat untuk uji penilaian.",
        due_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        max_score: 100,
        rubric: [],
      },
    });
    expect(assignmentResponse.status()).toBe(201);
    const assignmentId = (await assignmentResponse.json()).data.id as string;
    expect(
      (
        await teacherContext.request.post(`/api/assignments/${assignmentId}/publish`, {
          headers: { Origin: BASE_URL },
        })
      ).status(),
    ).toBe(200);

    await signInAsRole(
      studentContext.pages()[0] ?? (await studentContext.newPage()),
      "student",
    );
    expect(
      (
        await studentContext.request.post(`/api/assignments/${assignmentId}/submit`, {
          headers: { Origin: BASE_URL },
          data: {
            content: "Jawaban sintetis untuk pengujian.",
            attachment_url: "https://example.org/jawaban-sintetis.pdf",
          },
        })
      ).status(),
    ).toBe(200);
    const submissions = await (
      await teacherContext.request.get(
        `/api/assignments/${assignmentId}/submissions?per_page=20`,
      )
    ).json();
    const submissionId = submissions.data[0]?.id as string | undefined;
    expect(submissionId).toBeTruthy();
    expect(submissions.data[0]?.attachment_url).toBe(
      "https://example.org/jawaban-sintetis.pdf",
    );
    expect(
      (
        await teacherContext.request.post(
          `/api/assignments/submissions/${submissionId}/grade`,
          {
            headers: { Origin: BASE_URL },
            data: { score: 0, feedback: "Nilai nol disimpan sebagai nilai sah." },
          },
        )
      ).status(),
    ).toBe(200);
    expect(
      (
        await adminContext.request.post(`/api/assignments/submissions/${submissionId}/grade`, {
          headers: { Origin: BASE_URL },
          data: { score: 0, feedback: "Admin hanya membaca rekap nilai." },
        })
      ).status(),
    ).toBe(403);

    const studentAssignments = await (
      await studentContext.request.get(
        `/api/assignments?course_id=${courseId}&search=${encodeURIComponent(`Tugas nilai nol ${stamp}`)}`,
      )
    ).json();
    expect(studentAssignments.data[0]?.submission).toMatchObject({
      score: 0,
      feedback: "Nilai nol disimpan sebagai nilai sah.",
    });
    expect(
      (
        await studentContext.request.get(`/api/assignments?course_id=${isolatedCourseId}`)
      ).status(),
    ).toBe(403);
    expect(
      (
        await teacherContext.request.post("/api/assignments", {
          headers: { Origin: BASE_URL },
          data: {
            course_id: isolatedCourseId,
            title: `Tidak boleh ${stamp}`,
            instructions: "Uji batas course.",
            due_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            max_score: 100,
            rubric: [],
          },
        })
      ).status(),
    ).toBe(403);

    const dashboard = await (await adminContext.request.get("/api/analytics/dashboard")).json();
    const row = dashboard.data.grade_summary.find(
      (item: { class_name: string; course_name: string }) =>
        item.class_name === className && item.course_name === `Course ${stamp}`,
    );
    expect(row).toMatchObject({ graded_count: 1, average_percentage: 0 });
    const secondClassRow = dashboard.data.grade_summary.find(
      (item: { class_name: string; course_name: string }) =>
        item.class_name === isolatedClassName &&
        item.course_name === `Course Terisolasi ${stamp}`,
    );
    expect(secondClassRow).toMatchObject({ graded_count: 0, average_percentage: null });
    expect(
      dashboard.data.grade_summary.some(
        (item: { class_name: string }) => item.class_name === className,
      ),
    ).toBe(true);
    await adminPage.goto("/dashboard");
    await expect(
      adminPage.getByRole("heading", { name: "Rekap nilai lintas kelas" }),
    ).toBeVisible();
    const summaryRow = adminPage
      .locator('section[aria-labelledby="grade-summary-title"] tbody tr')
      .filter({ hasText: `Course ${stamp}` });
    await expect(summaryRow).toBeVisible();
    await expect(summaryRow).toContainText(className);
    const isolatedSummaryRow = adminPage
      .locator('section[aria-labelledby="grade-summary-title"] tbody tr')
      .filter({ hasText: `Course Terisolasi ${stamp}` });
    await expect(isolatedSummaryRow).toContainText(isolatedClassName);
  } finally {
    await adminContext.close();
    await teacherContext.close();
    await studentContext.close();
  }
});
test("assigned teachers can download, import, and export course workbooks", async ({
  page,
}) => {
  await signInAsRole(page, "teacher");
  await page.goto("/materials");
  await expect(page.getByRole("heading", { name: "Kelola lewat workbook" })).toBeVisible();

  const templateResponse = await page.request.get("/api/learning/workbooks/template");
  expect(templateResponse.status()).toBe(200);
  expect(templateResponse.headers()["content-type"]).toContain("spreadsheetml.sheet");
  expect((await templateResponse.body()).subarray(0, 4)).toEqual(
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  );

  const coursesResponse = await page.request.get("/api/courses?per_page=100");
  expect(coursesResponse.status()).toBe(200);
  const courses = await coursesResponse.json();
  const courseId = courses.data[0]?.id as string | undefined;
  expect(courseId).toBeTruthy();

  const stamp = uniqueE2eLabel("run");
  const materialTitle = `E2E workbook materi ${stamp}`;
  const assignmentTitle = `E2E workbook tugas ${stamp}`;
  const quizTitle = `E2E workbook kuis ${stamp}`;
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Panduan");
  workbook.addWorksheet("Materi").addRows([
    ["", ""],
    ["", ""],
    ["Judul", "Ringkasan", "Isi materi", "Urutan", "Menit baca"],
    [materialTitle, "Ringkasan dari workbook", "Isi materi dari workbook", 1, 7],
  ]);
  workbook.addWorksheet("Tugas").addRows([
    ["", ""],
    ["", ""],
    [
      "Judul",
      "Instruksi",
      "Tenggat WIB (YYYY-MM-DD HH:mm)",
      "Skor maksimal",
      "Rubrik JSON opsional",
    ],
    [
      assignmentTitle,
      "Instruksi dari workbook",
      formatFutureWib(),
      100,
      JSON.stringify([
        {
          id: "analysis",
          title: "Analisis",
          description: "Alasan dijelaskan dengan runtut.",
          max_score: 60,
        },
        {
          id: "result",
          title: "Hasil",
          description: "Hasil akhir tepat.",
          max_score: 40,
        },
      ]),
    ],
  ]);
  workbook.addWorksheet("Kuis").addRows([
    ["", ""],
    ["", ""],
    [
      "Judul kuis",
      "Petunjuk kuis",
      "Maks. percobaan",
      "Urutan",
      "Materi terkait (judul opsional)",
      "Pertanyaan",
      "Poin",
      "Pilihan A",
      "Pilihan B",
      "Pilihan C",
      "Pilihan D",
      "Kunci (A-D)",
      "Pembahasan",
    ],
    [
      quizTitle,
      "Petunjuk dari workbook",
      2,
      3,
      materialTitle,
      "Berapakah 6 × 7?",
      2,
      "42",
      "36",
      "",
      "",
      "A",
      "42 adalah hasilnya.",
    ],
  ]);
  const fileBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
  const importPath = `/api/learning/workbooks/courses/${courseId}/import`;
  const importResponse = await page.request.post(importPath, {
    headers: { Origin: BASE_URL },
    multipart: {
      file: {
        name: "yuupz-e2e-workbook.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: fileBuffer,
      },
    },
  });
  const importResult = await importResponse.json();
  expect(importResponse.status(), JSON.stringify(importResult)).toBe(201);
  expect(importResult.data).toEqual({
    materials: 1,
    assignments: 1,
    quizzes: 1,
  });

  const exportResponse = await page.request.get(
    `/api/learning/workbooks/courses/${courseId}/export`,
  );
  expect(exportResponse.status()).toBe(200);
  const exportedWorkbook = new ExcelJS.Workbook();
  await exportedWorkbook.xlsx.load(
    Buffer.from(await exportResponse.body()) as unknown as Parameters<
      typeof exportedWorkbook.xlsx.load
    >[0],
  );
  expect(columnContains(exportedWorkbook.getWorksheet("Materi"), 1, materialTitle)).toBe(true);
  expect(columnContains(exportedWorkbook.getWorksheet("Tugas"), 1, assignmentTitle)).toBe(true);
  expect(
    columnTextIncludes(exportedWorkbook.getWorksheet("Tugas"), 5, '"title":"Analisis"'),
  ).toBe(true);
  expect(columnContains(exportedWorkbook.getWorksheet("Kuis"), 1, quizTitle)).toBe(true);

  const duplicateImport = await page.request.post(importPath, {
    headers: { Origin: BASE_URL },
    multipart: {
      file: {
        name: "yuupz-e2e-workbook.xlsx",
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: fileBuffer,
      },
    },
  });
  expect(duplicateImport.status()).toBe(409);
});

test("students complete a practice quiz and teachers publish course announcements", async ({
  browser,
}) => {
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const studentPage = await studentContext.newPage();
  const teacherPage = await teacherContext.newPage();
  const quizTitle = uniqueE2eLabel("E2E kuis");
  const announcementTitle = uniqueE2eLabel("E2E agenda");

  try {
    await signInAsRole(studentPage, "student");
    await studentPage.goto("/student/practice");
    const quizListResponse = await studentContext.request.get("/api/practice-quizzes");
    expect(quizListResponse.status()).toBe(200);
    const quizList = await quizListResponse.json();
    expect(quizList.data.length).toBeGreaterThan(0);
    const firstQuiz = quizList.data[0] as { id: string; title: string };
    const quizCard = studentPage
      .locator("article")
      .filter({ hasText: firstQuiz.title })
      .first();
    await expect(quizCard).toBeVisible();
    const quizDetailsResponse = await studentContext.request.get(
      `/api/practice-quizzes/${firstQuiz.id}`,
    );
    const quizDetails = await quizDetailsResponse.json();
    expect(quizDetails.data.questions[0]).not.toHaveProperty("explanation");
    expect(quizDetails.data.questions[0].options[0]).not.toHaveProperty("is_correct");
    await quizCard.getByRole("button", { name: "Mulai kuis" }).click();
    await expect(studentPage).toHaveURL(/\/student\/practice\/attempts\//);
    await expect(
      studentPage.getByRole("heading", { name: firstQuiz.title, exact: true }),
    ).toBeVisible();
    await studentPage.locator('input[type="radio"]').first().check();
    await studentPage.getByRole("button", { name: "Kumpulkan jawaban" }).click();
    await expect(studentPage.getByText(/Skor \d+(\.\d+)? dari/)).toBeVisible();
    const attemptId = new URL(studentPage.url()).pathname.split("/").at(-1);
    const submittedAttemptResponse = await studentContext.request.get(
      `/api/practice-quizzes/attempts/${attemptId}`,
    );
    const submittedAttempt = await submittedAttemptResponse.json();
    expect(submittedAttempt.data.answers[0]).toHaveProperty("correct_option_id");
    expect(submittedAttempt.data.answers[0]).toHaveProperty("explanation");

    await signInAsRole(teacherPage, "teacher");
    await teacherPage.goto("/practice");
    await teacherPage.getByRole("button", { name: "Buat kuis" }).click();
    const quizDialog = teacherPage.getByRole("dialog");
    await quizDialog.getByLabel("Judul kuis").fill(quizTitle);
    await quizDialog.getByPlaceholder("Tulis pertanyaan").fill("Berapakah hasil 6 × 7?");
    await quizDialog.getByPlaceholder("Pilihan 1").fill("42");
    await quizDialog.getByPlaceholder("Pilihan 2").fill("36");
    await quizDialog
      .getByRole("radio", { name: "Tandai pilihan 1 sebagai jawaban benar" })
      .check();
    await quizDialog.getByRole("button", { name: "Simpan draft" }).click();
    const authoredQuiz = teacherPage.locator("article").filter({ hasText: quizTitle }).first();
    await expect(authoredQuiz).toContainText("Draft");
    await authoredQuiz.getByRole("button", { name: "Publikasikan" }).click();
    await expect(authoredQuiz).toContainText("Dipublikasikan");

    await teacherPage.goto("/announcements");
    await teacherPage.getByRole("button", { name: "Buat pengumuman" }).click();
    await teacherPage.getByLabel("Judul").fill(announcementTitle);
    await teacherPage
      .getByLabel("Isi pengumuman")
      .fill("Sesi diskusi dimulai pukul 09.00 WIB. Siapkan pertanyaan dari materi.");
    await teacherPage.getByRole("button", { name: "Simpan draft" }).click();
    const announcement = teacherPage
      .locator("article")
      .filter({ hasText: announcementTitle })
      .first();
    await expect(announcement).toContainText("Draft");
    await announcement.getByRole("button", { name: "Publikasikan" }).click();
    await expect(announcement).not.toContainText("Draft");

    await studentPage.goto("/announcements");
    await expect(studentPage.getByText(announcementTitle)).toBeVisible();
    await studentPage.goto("/learning-calendar");
    await expect(studentPage.getByRole("heading", { name: "Kalender belajar" })).toBeVisible();
  } finally {
    await teacherContext.close();
    await studentContext.close();
  }
});

test("enrolled student submits work and the assigned teacher grades by rubric", async ({
  browser,
}) => {
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const studentPage = await studentContext.newPage();
  const teacherPage = await teacherContext.newPage();
  const assignmentTitle = uniqueE2eLabel("E2E rubrik");
  const submissionText = `E2E: ${SUBMISSION_TEXT}`;
  const rubric = [
    {
      id: "analysis",
      title: "Analisis",
      description: "Alasan dijelaskan dengan runtut.",
      max_score: 60,
    },
    {
      id: "result",
      title: "Hasil",
      description: "Hasil akhir tepat.",
      max_score: 40,
    },
  ];

  try {
    await signInAsRole(teacherPage, "teacher");
    const existingAssignments = await teacherContext.request.get(
      `/api/assignments?search=${encodeURIComponent(ASSIGNMENT_TITLE)}&per_page=100`,
    );
    expect(existingAssignments.status()).toBe(200);
    const existingData = await existingAssignments.json();
    const teacherCourseIds = new Set(
      existingData.data.map((item: { title: string; course_id: string }) => item.course_id),
    );
    await signInAsRole(studentPage, "student");
    const enrolledAssignments = await studentContext.request.get(
      `/api/assignments?search=${encodeURIComponent(ASSIGNMENT_TITLE)}&per_page=100`,
    );
    expect(enrolledAssignments.status()).toBe(200);
    const enrolledData = await enrolledAssignments.json();
    const courseId = enrolledData.data.find(
      (item: { title: string; course_id: string }) =>
        item.title === ASSIGNMENT_TITLE && teacherCourseIds.has(item.course_id),
    )?.course_id as string | undefined;
    expect(courseId).toBeTruthy();
    if (!courseId) throw new Error("Tidak ada course yang dimiliki guru dan diikuti siswa.");

    const createResponse = await teacherContext.request.post("/api/assignments", {
      headers: { Origin: BASE_URL },
      data: {
        course_id: courseId,
        title: assignmentTitle,
        instructions: "Jawab pertanyaan dan jelaskan proses berpikirmu.",
        due_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        max_score: 100,
        rubric,
      },
    });
    expect(createResponse.status()).toBe(201);
    const createdAssignment = await createResponse.json();
    const assignmentId = createdAssignment.data.id as string;
    expect(createdAssignment.data.rubric).toEqual(rubric);

    const publishResponse = await teacherContext.request.post(
      `/api/assignments/${assignmentId}/publish`,
      { headers: { Origin: BASE_URL } },
    );
    expect(publishResponse.status()).toBe(200);

    await studentPage.goto("/student/assignments");
    await studentPage.getByRole("searchbox", { name: "Cari tugas" }).fill(assignmentTitle);

    const studentAssignment = studentPage
      .locator("article")
      .filter({ hasText: assignmentTitle })
      .first();
    await expect(studentAssignment).toContainText("Belum dikumpulkan");
    await studentAssignment.getByRole("button", { name: "Tulis jawaban" }).click();
    await studentAssignment.getByRole("textbox", { name: "Jawaban" }).fill(submissionText);
    await studentAssignment.getByRole("button", { name: "Kumpulkan tugas" }).click();
    await expect(studentAssignment).toContainText("Menunggu penilaian");

    await teacherPage.goto("/assignments");
    await teacherPage.getByRole("searchbox", { name: "Cari tugas" }).fill(assignmentTitle);

    const teacherAssignmentCard = teacherPage
      .locator("article")
      .filter({ hasText: assignmentTitle })
      .first();
    await teacherAssignmentCard.getByRole("button", { name: "Lihat pengumpulan" }).click();

    const submission = teacherPage
      .locator("article")
      .filter({ hasText: demoFullNameFor("student") })
      .filter({ hasText: submissionText });
    await expect(submission).toBeVisible();
    await submission.getByRole("spinbutton", { name: "Nilai Analisis" }).fill("58");
    await submission
      .getByRole("textbox", { name: "Umpan balik Analisis" })
      .fill("Penalaran cukup jelas.");
    await submission.getByRole("spinbutton", { name: "Nilai Hasil" }).fill("35");
    await submission
      .getByRole("textbox", { name: "Umpan balik", exact: true })
      .fill("Sudah memenuhi tujuan tugas.");
    await submission.getByRole("button", { name: "Simpan nilai" }).click();
    await expect(submission).toContainText("93 / 100");
    await expect(submission).toContainText("Sudah dinilai");

    await studentPage.reload();
    await expect(studentAssignment).toContainText("Sudah dinilai");
    await expect(studentAssignment).toContainText("93 / 100");
    await expect(studentAssignment).toContainText("Rincian rubrik");
    await expect(studentAssignment).toContainText("58 / 60 poin");
    await expect(studentAssignment).toContainText("Penalaran cukup jelas.");
  } finally {
    await teacherContext.close();
    await studentContext.close();
  }
});

function formatFutureWib(): string {
  const dueAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000);
  const year = dueAt.getUTCFullYear();
  const month = String(dueAt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dueAt.getUTCDate()).padStart(2, "0");
  const hour = String(dueAt.getUTCHours()).padStart(2, "0");
  const minute = String(dueAt.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function columnContains(
  worksheet: ExcelJS.Worksheet | undefined,
  column: number,
  expected: string,
): boolean {
  if (!worksheet) return false;
  let found = false;
  worksheet.eachRow((row) => {
    if (row.getCell(column).text === expected) found = true;
  });
  return found;
}

function columnTextIncludes(
  worksheet: ExcelJS.Worksheet | undefined,
  column: number,
  expected: string,
): boolean {
  if (!worksheet) return false;
  let found = false;
  worksheet.eachRow((row) => {
    if (row.getCell(column).text.includes(expected)) found = true;
  });
  return found;
}

test("public home role explorer and task flow work with keyboard at every viewport", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.waitForFunction(() => document.querySelector('[data-motion="ready"]') !== null);

  for (const item of await page.locator("[data-reveal]").all()) {
    await item.scrollIntoViewIfNeeded();
    await expect(item).toHaveAttribute("data-visible", "true");
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  await expect(page.locator("main > section")).toHaveCount(5);
  await expect(page.getByRole("link", { name: "Masuk ke ruang belajar" })).toHaveAttribute(
    "href",
    "/login",
  );

  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 960 });
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth, "landing at " + width + "px").toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (width === 390 || width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath("landing-" + width + ".png"),
        fullPage: false,
        style: "nextjs-portal { display: none !important; }",
      });
    }
  }

  const roleTabs = page
    .getByRole("tablist", { name: "Jelajahi peran di Yuupz" })
    .getByRole("tab");
  await roleTabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(roleTabs.nth(1)).toBeFocused();
  await expect(roleTabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#role-panel")).toContainText("publikasikan materi");
  await page.keyboard.press("ArrowRight");
  await expect(roleTabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#role-panel")).toContainText("umpan balik");

  const learningTabs = page
    .getByRole("tablist", { name: "Tahapan alur belajar" })
    .getByRole("tab");
  await expect(learningTabs).toHaveCount(6);
  await learningTabs.first().focus();
  const stepDetails = [
    "Admin menyiapkan kelas",
    "Guru membagikan kegiatan",
    "Siswa mengirim tugas",
    "Guru menilai kiriman",
    "Kurikulum meninjau rekap",
    "Kepala Sekolah membaca ringkasan",
  ];
  for (const [index, detail] of stepDetails.entries()) {
    if (index > 0) await page.keyboard.press("ArrowRight");
    await expect(learningTabs.nth(index)).toBeFocused();
    await expect(learningTabs.nth(index)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#learning-step-panel")).toContainText(detail);
  }

  await page.getByRole("link", { name: "Masuk ke ruang belajar" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("Kepala Sekolah and Kurikulum demo accounts receive only their scoped reports", async ({
  browser,
}) => {
  for (const fixture of FOUNDATION_ROLE_FIXTURES) {
    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await context.newPage();
      await signInAsRole(page, fixture.role);
      const dashboardTitle = demoFullNameFor(fixture.role).split(/\s+/)[0]!;
      await expect(page.getByRole("heading", { level: 1, name: dashboardTitle })).toBeVisible();

      const reportPath =
        fixture.role === "headmaster" ? "/headmaster/summary" : "/curriculum/grade-report";
      const reportHeading =
        fixture.role === "headmaster" ? "Ringkasan Nilai Tugas" : "Rekap Akademik";
      const navigationLabels =
        fixture.role === "headmaster"
          ? ["Ringkasan nilai tugas", "Catatan evaluasi"]
          : ["Daftar Guru", "Rekap akademik", "Tindak lanjut"];

      for (const width of [320, 390, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/dashboard");
        await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
        const viewport = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        expect(viewport.scrollWidth, "role page at " + width + "px").toBeLessThanOrEqual(
          viewport.clientWidth,
        );
        if (width === 1280) {
          const navigation = page.getByRole("navigation", { name: "Navigasi utama" });
          for (const label of navigationLabels) {
            await expect(
              navigation.getByRole("link", { name: label, exact: true }),
            ).toBeVisible();
          }
        }
      }

      await page.goto(reportPath);
      await expect(
        page.getByRole("heading", { name: reportHeading, exact: true }),
      ).toBeVisible();
      if (fixture.role === "curriculum_coordinator") {
        await page.goto("/curriculum/teachers");
        await expect(
          page.getByRole("heading", { name: "Daftar Guru", exact: true }),
        ).toBeVisible();
      }

      for (const route of [
        "/academics",
        "/users",
        "/materials",
        "/assignments",
        "/practice",
        "/announcements",
        "/learning-calendar",
        "/learning-insights",
        "/student/materials",
        "/gradebook",
      ]) {
        await page.goto(route);
        await expect(page).toHaveURL(/\/dashboard$/);
      }

      const otherRoleRoutes =
        fixture.role === "headmaster"
          ? ["/curriculum/teachers", "/curriculum/grade-report", "/curriculum/follow-ups"]
          : ["/headmaster/summary", "/headmaster/evaluations"];
      for (const route of otherRoleRoutes) {
        await page.goto(route);
        await expect(page).toHaveURL(/\/dashboard$/);
      }

      for (const apiPath of [
        "/api/users?per_page=5",
        "/api/analytics/dashboard",
        "/api/materials",
        "/api/learning/calendar?from=2026-12-01&to=2027-01-01",
      ]) {
        const response = await context.request.get(apiPath);
        expect(response.status(), "denied API " + apiPath).toBe(403);
      }

      const gradeReportResponse = await context.request.get("/api/analytics/grade-report");
      expect(gradeReportResponse.status()).toBe(200);
      const gradeReport = (await gradeReportResponse.json()).data;
      if (fixture.role === "headmaster") {
        const serialized = JSON.stringify(gradeReport);
        expect(gradeReport.role).toBe("headmaster");
        expect(serialized).not.toContain(demoFullNameFor("student"));
        expect(serialized).not.toContain(demoIdentifierFor("student"));
        expect(serialized).not.toMatch(/student_(?:id|name)|identifier/);
        const courseId = gradeReport.grade_summary[0]?.course_id ?? "000000000000000000000078";
        const detailResponse = await context.request.get(
          "/api/analytics/grade-report?course_id=" + courseId,
        );
        expect(detailResponse.status()).toBe(400);
      } else {
        expect(gradeReport.role).toBe("curriculum_coordinator");
        expect(gradeReport).toHaveProperty("teachers");
        expect(gradeReport.selected_course).toBeNull();
      }

      await page.goto("/dashboard");
      await page.getByRole("button", { name: "Keluar" }).click();
      await expect(page).toHaveURL(/\/login$/);
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login$/);
    } finally {
      await context.close();
    }
  }
});
