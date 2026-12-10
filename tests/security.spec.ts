import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "playwright/test";

const stateKey = "oskemen-culture-state-v1";
const adminEmail = "admin@oskemen.culture";

async function login(page: Page, email: string, password: string) {
  await page.getByLabel("Почта", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

async function storedAccount(page: Page, email: string) {
  return page.evaluate(({ key, address }) => {
    const snapshot = JSON.parse(localStorage.getItem(key) ?? "{}");
    return snapshot.accounts?.find((account: { email: string }) => account.email === address);
  }, { key: stateKey, address: email });
}

test("локальная настройка администратора сохраняет доступ после повторного входа", async ({ page }) => {
  const password = "LocalAdmin-Test-42";
  await page.goto("/auth?setup=admin");
  await expect(page.getByRole("heading", { name: "Настройка локального администратора" })).toBeVisible();
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Создать администратора" }).click();
  await expect(page.getByRole("heading", { name: "Админ-панель" })).toBeVisible();
  await page.evaluate((key) => {
    const snapshot = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...snapshot, currentUserId: null }));
  }, stateKey);
  await page.goto("/auth?from=%2Fadmin");
  await login(page, adminEmail, password);
  await expect(page.getByRole("heading", { name: "Админ-панель" })).toBeVisible();
  await expect.poll(() => storedAccount(page, adminEmail)).toMatchObject({ passwordAlgorithm: "pbkdf2-sha256" });
});

test("снимок прежней сборки теряет встроенного администратора и его сессию", async ({ page }) => {
  await page.addInitScript(({ key, email }) => {
    localStorage.setItem(key, JSON.stringify({
      version: 3, users: [{ id: "u-admin", role: "admin" }],
      accounts: [{ email, userId: "u-admin", password: "Legacy-Test-Only" }],
      currentUserId: "u-admin",
    }));
  }, { key: stateKey, email: adminEmail });
  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await expect.poll(() => storedAccount(page, adminEmail)).toBeUndefined();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).currentUserId, stateKey)).toBeNull();
});

test("регистрация сохраняет только PBKDF2-хэш и соль пароля", async ({ page }) => {
  const email = "hash-check@example.test";
  await page.goto("/auth");
  await page.getByRole("button", { name: "Регистрация", exact: true }).click();
  await page.getByLabel("Имя", { exact: true }).fill("Участник проверки");
  await page.getByLabel("Почта", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("Register-Test-42");
  await page.getByRole("button", { name: "Создать профиль" }).click();
  await expect(page).toHaveURL(/\/navigation$/);
  const account = await storedAccount(page, email);
  expect(account).toMatchObject({ passwordAlgorithm: "pbkdf2-sha256", salt: expect.stringMatching(/^[0-9a-f]{32}$/) });
  expect(account.passwordHash).toMatch(/^[0-9a-f]{64}$/);
  expect(account).not.toHaveProperty("password");
});

test("успешный вход обновляет старый локальный SHA-256-хэш", async ({ page }) => {
  const email = "migration@example.test";
  const password = "Migration-Test-42";
  const salt = "234567890abcdef1234567890abcdef1";
  const passwordHash = createHash("sha256").update(salt + password).digest("hex");
  await page.addInitScript(({ key, email, salt, passwordHash }) => {
    localStorage.setItem(key, JSON.stringify({
      version: 3, accounts: [{ email, salt, passwordHash, userId: "u-erzhan" }],
    }));
  }, { key: stateKey, email, salt, passwordHash });
  await page.goto("/auth?from=%2Fguide");
  await login(page, email, password);
  await expect(page).toHaveURL(/\/guide$/);
  await expect.poll(() => storedAccount(page, email)).toMatchObject({
    passwordAlgorithm: "pbkdf2-sha256", salt: expect.not.stringMatching(salt),
  });
});

test("вход игнорирует внешний адрес возврата", async ({ page }) => {
  await page.goto("/auth?from=" + encodeURIComponent("https://elsewhere.example.test/"));
  await login(page, "demo@oskemen.kz", "demo1234");
  await expect(page).toHaveURL((url) => url.hostname === "127.0.0.1" && url.pathname === "/");
  await page.goto("/admin/reports");
  await expect(page).toHaveURL((url) => url.pathname === "/");
});

test("политика CSP из Vercel пропускает тему, вход и карточку каталога", async ({ page, baseURL }) => {
  const config = JSON.parse(await readFile("vercel.json", "utf8"));
  const responseHeaders = Object.fromEntries(
    config.headers.find(({ source }: { source: string }) => source === "/(.*)").headers
      .map(({ key, value }: { key: string; value: string }) => [key, value]),
  );
  await page.addInitScript(() => {
    localStorage.setItem("oskemen-theme", "light");
    window.addEventListener("securitypolicyviolation", (event) => {
      document.documentElement.dataset.cspViolation = event.effectiveDirective;
    });
  });
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (new URL(request.url()).origin !== baseURL) return route.abort();
    if (request.resourceType() !== "document") return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), ...responseHeaders } });
  });
  await page.goto("/auth?from=%2Fguide");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await login(page, "demo@oskemen.kz", "demo1234");
  await expect(page.getByRole("button", { name: "Открыть место: Набережная Иртыша" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-csp-violation", /.+/);
});
