import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "playwright/test";

const embankment = "Набережная Иртыша";
const museum = "Историко-краеведческий музей";
const saturday = "Суббота в Усть-Каменогорске";
const guideLink = "/guide?place=place-embankment";
const eventLink = "/events?event=event-museum-night";
const postLink = "/feed?post=post-1";
const routeLink = "/routes/route-saturday";

test.beforeEach(async ({ page, baseURL }) => {
  // Основные сценарии не зависят от доступности тайлов и внешних сервисов.
  await page.route("**/*", (request) =>
    new URL(request.request().url()).origin === baseURL ? request.continue() : request.abort(),
  );
});

async function signIn(page: Page, next = "/") {
  await page.goto(next === "/" ? "/auth" : `/auth?from=${encodeURIComponent(next)}`);
  await page.getByLabel("Почта", { exact: true }).fill("demo@oskemen.kz");
  await page.getByLabel("Пароль", { exact: true }).fill("demo1234");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname + url.search === next);
}

async function createEvening(page: Page, title: string) {
  await page.getByRole("textbox", { name: "Название вечера" }).fill(title);
  await page.getByRole("button", { name: "Создать вечер", exact: true }).click();
  await expect(page).toHaveURL(/\/routes\/together\/[\da-f-]{36}$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

test("гость с главной попадает на страницу входа", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
});

test("неверный локальный пароль оставляет пользователя на форме", async ({ page }) => {
  await page.goto("/auth");
  await page.getByLabel("Почта", { exact: true }).fill("demo@oskemen.kz");
  await page.getByLabel("Пароль", { exact: true }).fill("wrong1234");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/парол/i);
  await expect(page).toHaveURL(/\/auth$/);
});

test("демосессия сохраняется после перезагрузки", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === "/");
});

test("регистрация ведёт в раздел знакомства с сайтом", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Регистрация", exact: true }).click();
  await page.getByLabel("Имя", { exact: true }).fill("Тестовый участник");
  await page.getByLabel("Почта", { exact: true }).fill("participant@example.test");
  await page.getByLabel("Пароль", { exact: true }).fill("demoPass1234");
  await page.getByRole("button", { name: "Создать профиль" }).click();
  await expect(page).toHaveURL(/\/navigation$/);
  await expect(page.locator("main h1")).toBeVisible();
});

test("гостевой профиль предлагает войти", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByRole("link", { name: "Войти в аккаунт" })).toBeVisible();
});

test("обычный пользователь не получает доступ к админке", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin");
  await expect(page).toHaveURL((url) => url.pathname === "/");
});

test("поиск в гиде показывает пустой результат и сбрасывает фильтры", async ({ page }) => {
  await page.goto("/guide");
  const search = page.getByRole("textbox", { name: "Поиск по местам" });
  await search.fill("zzzz-place-does-not-exist");
  await expect(page.getByRole("heading", { name: "Здесь пока пусто" })).toBeVisible();
  await page.getByRole("button", { name: "Сбросить фильтры" }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("button", { name: `Открыть место: ${embankment}`, exact: true })).toBeVisible();
});

test("прямая ссылка открывает место, Escape закрывает карточку", async ({ page }) => {
  await page.goto(guideLink);
  await expect(page.getByRole("dialog").getByText(embankment, { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/guide$/);
});

test("Shift+Tab из начального фокуса карточки оставляет фокус в диалоге", async ({ page }) => {
  await page.goto(guideLink);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
});

test("Escape возвращает фокус на карточку, которая открыла диалог", async ({ page }) => {
  await page.goto("/guide");
  const trigger = page.getByRole("button", { name: `Открыть место: ${embankment}`, exact: true });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("избранное места сохраняется и доступно для снятия", async ({ page }) => {
  await signIn(page, guideLink);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "В избранное", exact: true }).click();
  await page.reload();
  const favorite = dialog.getByRole("button", { name: "В избранном", exact: true });
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await favorite.click();
  await expect(dialog.getByRole("button", { name: "В избранное", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("горячая клавиша открывает поиск по городу и ведёт к месту", async ({ page }) => {
  await page.goto("/guide");
  await expect(page.getByRole("heading", { name: "Городской гид" })).toBeVisible();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Поиск по городу" });
  await dialog.getByRole("textbox", { name: "Поиск по городу" }).fill(embankment);
  await dialog.getByRole("button", { name: new RegExp(embankment) }).click();
  await expect(page).toHaveURL(/place=place-embankment$/);
  await expect(page.getByRole("dialog").getByText(embankment, { exact: true })).toBeVisible();
});

test("карта открывает режим готового маршрута по ссылке", async ({ page }) => {
  await page.goto("/map?route=route-saturday");
  await expect(page.getByRole("heading", { name: saturday, exact: true })).toBeVisible();
});

test("после входа гость возвращается к форме добавления места", async ({ page }) => {
  await page.goto("/map?add=1");
  await expect(page).toHaveURL(/\/auth$/);
  await page.getByLabel("Почта", { exact: true }).fill("demo@oskemen.kz");
  await page.getByLabel("Пароль", { exact: true }).fill("demo1234");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Добавить своё место" })).toBeVisible();
});

test("открытие поста по ссылке показывает его заголовок", async ({ page }) => {
  await page.goto(postLink);
  await expect(page.getByRole("dialog").getByText("Тихий час на Иртыше", { exact: true })).toBeVisible();
});

test("комментарий к посту сохраняется после обновления", async ({ page }) => {
  await signIn(page, postLink);
  const dialog = page.getByRole("dialog");
  const comment = "Хорошее место для вечерней прогулки.";
  await dialog.getByRole("textbox", { name: "Написать комментарий…" }).fill(comment);
  await dialog.getByRole("button", { name: "Отправить комментарий" }).click();
  await expect(dialog.getByText(comment, { exact: true })).toBeVisible();
  await page.reload();
  await expect(dialog.getByText(comment, { exact: true })).toBeVisible();
});

test("афиша экспортирует корректную запись календаря", async ({ page }) => {
  await page.goto(eventLink);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Добавить в календарь" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.ics$/);
  const contents = await readFile(await file.path(), "utf8");
  expect(contents).toContain("BEGIN:VCALENDAR");
  expect(contents).toContain("BEGIN:VEVENT");
  expect(contents).toContain("Вечер в краеведческом музее");
});

test("событие из афиши можно сохранить и снять после перезагрузки", async ({ page }) => {
  await signIn(page, eventLink);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Сохранить событие" }).click();
  await page.reload();
  await dialog.getByRole("button", { name: "Сохранено", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Сохранить событие" })).toBeVisible();
});

test("готовый маршрут скачивается в HTML с остановками", async ({ page }) => {
  await page.goto(routeLink);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать для офлайна" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.html$/);
  const contents = await readFile(await file.path(), "utf8");
  expect(contents).toContain(saturday);
  expect(contents).toContain(embankment);
});

test("из двух мест гида можно собрать и сохранить маршрут", async ({ page }) => {
  await signIn(page, guideLink);
  await page.getByRole("dialog").getByRole("button", { name: "Добавить в маршрут" }).click();
  await page.goto("/guide?place=place-history-museum");
  await page.getByRole("dialog").getByRole("button", { name: "Добавить в маршрут" }).click();
  await page.goto("/routes/new");
  await expect(page.getByRole("tabpanel").getByRole("link", { name: embankment })).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("link", { name: new RegExp(museum, "i") })).toBeVisible();
  await page.getByLabel("Название маршрута").fill("Тестовая прогулка по городу");
  await page.reload();
  await expect(page.getByLabel("Название маршрута")).toHaveValue("Тестовая прогулка по городу");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page).toHaveURL(/\/routes\/(?!new$)[^/]+$/);
  await expect(page.getByRole("heading", { name: "Тестовая прогулка по городу" })).toBeVisible();
});

test("совместный вечер принимает предложение и сохраняет голос", async ({ page }) => {
  await page.goto("/routes/together");
  await createEvening(page, "Вечер у Иртыша");
  await page.getByRole("textbox", { name: "Поиск по названию или адресу" }).fill(embankment);
  await page.getByRole("combobox", { name: "Выбрать место" }).selectOption("place-embankment");
  await page.getByRole("button", { name: "Добавить место" }).click();
  const vote = page.getByRole("button", { name: `Голос за ${embankment}` });
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(vote).toHaveText("1");
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "false");
});

test("совместный вечер на основе готового маршрута переносит места", async ({ page }) => {
  await page.goto("/routes/together?from=route-saturday");
  await expect(page.getByRole("textbox", { name: "Название вечера" })).toHaveValue(saturday);
  await createEvening(page, saturday);
  await expect(page.getByRole("heading", { name: embankment, exact: true })).toBeVisible();
});

test("английский язык сохраняется при перезагрузке", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("button", { name: /Язык интерфейса/ }).click();
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("гид на ширине 390 px открывается без горизонтальной прокрутки", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/guide");
  await expect(page.getByRole("heading", { name: "Городской гид" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
