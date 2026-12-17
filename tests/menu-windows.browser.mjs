import { chromium, webkit } from "/tmp/pw/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";

mkdirSync("/opt/cursor/artifacts", { recursive: true });
const failures = [];
function check(name, ok, detail = "") {
  const line = `${ok ? "ok" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`;
  console.log(line);
  if (!ok) failures.push(line);
}

async function actions(page) {
  return page.locator(".chat-menu [role='menuitem']").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-action")));
}

async function labels(page) {
  return page.locator(".chat-menu [role='menuitem']").evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ""));
}

async function scenario(browserType, engine) {
  const browser = await browserType.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (error) => {
    const text = String(error);
    if (/sessionStorage|localStorage|sandboxed|insecure/i.test(text)) return;
    errors.push(text);
  });
  await page.addInitScript(() => localStorage.clear());
  await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Restore down" }).click();
  await page.locator(".chat-window").first().waitFor();

  check(`${engine} no dock`, (await page.locator(".window-dock, .window-switcher").count()) === 0);
  check(`${engine} no minimize button`, (await page.getByRole("button", { name: "Minimize" }).count()) === 0);
  const filled = await page.evaluate(() => {
    const main = document.querySelector(".main-panel")?.getBoundingClientRect();
    const desk = document.querySelector(".window-desktop")?.getBoundingClientRect();
    if (!main || !desk) return null;
    return { gap: Math.round(main.bottom - desk.bottom), main: Math.round(main.height), desk: Math.round(desk.bottom - desk.top) };
  });
  check(`${engine} desktop reaches the bottom`, filled?.gap === 0, JSON.stringify(filled));

  const controls = await page.locator(".chat-window .title-actions button").evaluateAll((nodes) =>
    nodes.map((node) => ({ label: node.getAttribute("aria-label"), display: getComputedStyle(node).display })),
  );
  check(
    `${engine} title controls are menu, maximize, close`,
    controls.filter((item) => item.display !== "none").map((item) => item.label).join("|") === "More actions for Showcase|Maximize|Close window",
    JSON.stringify(controls),
  );

  await page.locator(".chat-window").getByRole("button", { name: "More actions for Showcase" }).click();
  await page.locator(".chat-menu").waitFor();
  const windowActions = await actions(page);
  const windowLabels = await labels(page);
  check(
    `${engine} window menu actions`,
    windowActions.join() === "share,export-markdown,export-json,rename,pin,layout,delete" && windowLabels[5] === "Maximize" && windowLabels.includes("Unpin"),
    windowLabels.join(" | "),
  );
  const menuBox = await page.locator(".chat-menu").boundingBox();
  const inside = menuBox && menuBox.x >= 0 && menuBox.y >= 0 && menuBox.x + menuBox.width <= 1280 && menuBox.y + menuBox.height <= 800;
  check(`${engine} menu stays in the viewport`, Boolean(inside), JSON.stringify(menuBox));
  await page.locator(".chat-menu").screenshot({ path: `/opt/cursor/artifacts/chat-menu-${engine}.png` });

  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  check(`${engine} arrow moves in the menu`, focused === "Export Markdown", focused);
  await page.keyboard.press("u");
  const typed = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  check(`${engine} typeahead finds unpin`, typed === "Unpin", typed);
  await page.keyboard.press("Escape");
  const returned = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
  check(`${engine} escape returns to the menu button`, returned === "More actions for Showcase", returned);
  check(`${engine} escape leaves the window open`, (await page.locator(".chat-window").count()) === 1);

  const bar = await page.locator(".chat-window .window-titlebar").boundingBox();
  await page.mouse.move(bar.x + 30, bar.y + 16);
  await page.mouse.down();
  await page.mouse.move(bar.x + 620, bar.y + 16, { steps: 8 });
  await page.mouse.up();
  await page.locator(".chat-window").getByRole("button", { name: "More actions for Showcase" }).click();
  await page.getByRole("menuitem", { name: "Unpin" }).click();
  await page.locator(".chat-menu").waitFor({ state: "hidden" });
  const unpinned = await page.locator(".sidebar .thread-select", { hasText: "Showcase" }).locator("svg").count();
  check(`${engine} unpin clears the sidebar pin`, unpinned === 0, String(unpinned));
  await page.locator(".sidebar").getByRole("button", { name: "More actions for Showcase" }).click();
  const sidebarLabels = await labels(page);
  const sidebarActions = await actions(page);
  check(`${engine} sidebar menu matches and says Pin`, sidebarActions.join() === windowActions.join() && sidebarLabels[4] === "Pin" && sidebarLabels[5] === "Maximize", sidebarLabels.join(" | "));
  await page.keyboard.press("Escape");

  await page.locator(".chat-window").getByRole("button", { name: "More actions for Showcase" }).click();
  await page.getByRole("menuitem", { name: "Maximize" }).click();
  await page.locator(".chat-window").waitFor({ state: "hidden" });
  check(`${engine} maximize fills the pane`, (await page.locator(".topbar-title strong").innerText()) === "Showcase");
  await page.locator(".topbar").getByRole("button", { name: "More actions for Showcase" }).click();
  const paneLabels = await labels(page);
  check(`${engine} pane menu says Restore down`, (await actions(page)).join() === windowActions.join() && paneLabels[5] === "Restore down", paneLabels.join(" | "));
  await page.getByRole("menuitem", { name: "Delete" }).click();
  check(`${engine} delete asks for confirmation`, (await page.getByRole("menuitem", { name: "Confirm delete" }).count()) === 1);
  await page.keyboard.press("Escape");
  check(`${engine} escape closes the menu and keeps the chat`, (await page.locator(".chat-menu").count()) === 0 && (await page.locator(".topbar-title strong").innerText()) === "Showcase");

  await page.getByRole("button", { name: "Close window" }).click();
  await page.locator(".chat-window").waitFor({ state: "hidden" }).catch(() => undefined);
  check(`${engine} close leaves Showcase in the sidebar`, (await page.locator(".sidebar .thread-select", { hasText: "Showcase" }).count()) === 1);
  await page.locator(".sidebar .thread-select", { hasText: "Showcase" }).click();
  await page.locator(".topbar-title strong", { hasText: "Showcase" }).waitFor();
  check(`${engine} sidebar reopens the closed chat`, (await page.locator(".topbar-title strong").innerText()) === "Showcase");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const phone = await page.evaluate(() => {
    const main = document.querySelector(".main-panel")?.getBoundingClientRect();
    const composer = document.querySelector(".composer-wrap")?.getBoundingClientRect();
    return {
      dock: document.querySelectorAll(".window-dock, .window-switcher").length,
      minimize: document.querySelectorAll("[aria-label='Minimize']").length,
      gap: main && composer ? Math.round(main.bottom - composer.bottom) : null,
      scroll: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  check(`${engine} phone has no dock or gap`, phone.dock === 0 && phone.minimize === 0 && phone.gap === 0 && phone.scroll <= 1, JSON.stringify(phone));
  await page.locator(".topbar").getByRole("button", { name: "More actions for Showcase" }).click();
  check(`${engine} phone menu matches`, (await actions(page)).join() === windowActions.join(), (await labels(page)).join(" | "));
  const phoneBox = await page.locator(".chat-menu").boundingBox();
  check(
    `${engine} phone menu stays on screen`,
    Boolean(phoneBox && phoneBox.x >= -1 && phoneBox.y >= -1 && phoneBox.x + phoneBox.width <= 391 && phoneBox.y + phoneBox.height <= 845),
    JSON.stringify(phoneBox),
  );
  await page.keyboard.press("Escape");
  check(`${engine} no page errors`, errors.length === 0, errors.join("; "));
  await browser.close();
}

try {
  await scenario(chromium, "chromium");
  await scenario(webkit, "webkit");
} catch (error) {
  console.error(error);
  process.exit(1);
}
if (failures.length) {
  console.log("\nFAILURES\n" + failures.join("\n"));
  process.exit(1);
}
console.log("\nall checks passed");
