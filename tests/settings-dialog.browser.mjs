import { chromium, webkit } from "/tmp/pw/node_modules/playwright/index.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("/opt/cursor/artifacts", { recursive: true });
const failures = [];
function check(name, ok, detail = "") {
  const line = `${ok ? "ok" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`;
  console.log(line);
  if (!ok) failures.push(line);
}

async function styleOf(page, selector) {
  return page.locator(selector).evaluate((node) => {
    const button = node.getBoundingClientRect();
    const title = node.closest(".window-titlebar").getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      width: Math.round(button.width),
      height: Math.round(button.height),
      radius: style.borderRadius,
      background: style.backgroundColor,
      padding: style.padding,
      border: style.borderTopWidth,
      topGap: Math.round(button.top - title.top),
      bottomGap: Math.round(title.bottom - button.bottom),
      rightGap: Math.round(title.right - button.right),
      titleHeight: Math.round(title.height),
    };
  });
}

function stitch(leftPath, rightPath, outPath) {
  execFileSync("python3", ["-c", `
from PIL import Image
left = Image.open(${JSON.stringify(leftPath)}).convert("RGB")
right = Image.open(${JSON.stringify(rightPath)}).convert("RGB")
gap = 16
height = max(left.height, right.height)
canvas = Image.new("RGB", (left.width + right.width + gap, height), (120, 120, 120))
canvas.paste(left, (0, 0))
canvas.paste(right, (left.width + gap, 0))
canvas.save(${JSON.stringify(outPath)})
`]);
}

async function scenario(browserType, engine) {
  const browser = await browserType.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => localStorage.clear());
  await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Restore down" }).click();
  await page.locator(".chat-window").first().waitFor();

  const settings = page.getByRole("dialog", { name: "Settings" });
  async function openSettings() {
    await page.keyboard.press("Control+,");
    await settings.waitFor();
  }
  async function stays() {
    check(`${engine} settings stays open`, await settings.isVisible());
  }

  await openSettings();
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await stays();
  check(`${engine} light theme`, (await page.getByRole("button", { name: "Light", exact: true }).getAttribute("aria-pressed")) === "true");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await stays();
  check(`${engine} dark theme`, (await page.getByRole("button", { name: "Dark", exact: true }).getAttribute("aria-pressed")) === "true");
  await page.getByRole("button", { name: "Ocean", exact: true }).click();
  await stays();
  check(`${engine} ocean accent`, (await page.getByRole("button", { name: "Ocean", exact: true }).getAttribute("aria-pressed")) === "true");
  const beforeSwitch = await page.locator("#enter-to-send").isChecked();
  await page.getByText("Enter to send", { exact: true }).click();
  await stays();
  check(`${engine} switch toggles`, (await page.locator("#enter-to-send").isChecked()) !== beforeSwitch);

  const beforeTemp = await page.locator(".slider").innerText();
  const slider = page.locator('input[type="range"]');
  const sliderBox = await slider.boundingBox();
  const dialogBox = await page.locator(".dialog").boundingBox();
  await page.mouse.move(sliderBox.x + 12, sliderBox.y + sliderBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(dialogBox.x + dialogBox.width + 80, sliderBox.y + sliderBox.height / 2, { steps: 10 });
  await page.mouse.up();
  await stays();
  const afterTemp = await page.locator(".slider").innerText();
  check(`${engine} slider drag outside changes value`, afterTemp !== beforeTemp, `${beforeTemp} -> ${afterTemp}`);

  const panel = await page.locator(".dialog").boundingBox();
  await page.mouse.move(panel.x + 40, panel.y + 70);
  await page.mouse.down();
  await page.mouse.move(12, 12);
  await page.mouse.up();
  await stays();
  check(`${engine} drag out does not dismiss`, await settings.isVisible());

  await page.mouse.click(12, 12);
  await settings.waitFor({ state: "hidden" });
  check(`${engine} backdrop click closes`, !(await settings.isVisible().catch(() => false)));

  await openSettings();
  await page.keyboard.press("Escape");
  await settings.waitFor({ state: "hidden" });
  check(`${engine} escape closes`, true);

  await openSettings();
  await page.getByRole("button", { name: "Close settings" }).click();
  await settings.waitFor({ state: "hidden" });
  check(`${engine} close button closes`, true);

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.waitFor();
  await palette.locator("input").click();
  await palette.locator("input").fill("theme");
  check(`${engine} palette stays while typing`, await palette.isVisible());
  await page.mouse.click(12, 12);
  await palette.waitFor({ state: "hidden" });

  await page.locator(".chat-window").getByRole("button", { name: /More actions/ }).click();
  await page.getByRole("menuitem", { name: "Share" }).click();
  const share = page.getByRole("dialog", { name: "Share link" });
  await share.waitFor();
  await share.getByLabel("Share URL").click();
  check(`${engine} share stays on input click`, await share.isVisible());
  const shareClose = await styleOf(page, ".dialog .is-close");
  await page.mouse.click(12, 12);
  await share.waitFor({ state: "hidden" });

  async function bars(theme) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    const chatPath = `/opt/cursor/artifacts/title-chat-${engine}-${theme}.png`;
    const settingsPath = `/opt/cursor/artifacts/title-settings-${engine}-${theme}.png`;
    await page.locator(".chat-window .window-titlebar").screenshot({ path: chatPath });
    await openSettings();
    await page.locator(".dialog .window-titlebar").screenshot({ path: settingsPath });
    const chat = await styleOf(page, ".chat-window .is-close");
    const dialog = await styleOf(page, ".dialog .is-close");
    check(`${engine} ${theme} close matches chat`, JSON.stringify(chat) === JSON.stringify(dialog), `chat ${JSON.stringify(chat)} dialog ${JSON.stringify(dialog)}`);
    check(`${engine} ${theme} close is 28px`, dialog.width === 28 && dialog.height === 28 && dialog.titleHeight === 42, JSON.stringify(dialog));
    check(`${engine} ${theme} close inset`, dialog.topGap >= 6 && dialog.bottomGap >= 6 && dialog.rightGap >= 6 && dialog.rightGap <= 12, JSON.stringify(dialog));
    check(`${engine} ${theme} close is square not a pill`, dialog.radius === "8px" && dialog.padding === "0px" && dialog.background === "rgba(0, 0, 0, 0)", JSON.stringify(dialog));
    await stitch(chatPath, settingsPath, `/opt/cursor/artifacts/title-compare-${engine}-${theme}.png`);
    await page.keyboard.press("Escape");
  }
  await bars("light");
  await bars("dark");
  check(`${engine} share close matched the window control`, shareClose.width === 28 && shareClose.radius === "8px" && shareClose.padding === "0px", JSON.stringify(shareClose));
  await browser.close();
}

const missing = [];
try {
  await scenario(chromium, "chromium");
  await scenario(webkit, "webkit");
} catch (error) {
  console.error(error);
  process.exit(1);
}
if (failures.length || missing.length) {
  console.log("\nFAILURES\n" + failures.join("\n"));
  process.exit(1);
}
console.log("\nall checks passed");
