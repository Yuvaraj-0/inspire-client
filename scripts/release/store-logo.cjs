const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

module.exports = async function logo({ web, call, viewport, newContext }) {
  const password = randomUUID(),
    email = "logo@example.test";
  const { token } = await call("/auth/register", null, { email, password });
  const old = "https://images.example.test/previous.png";
  await call("/api/store", token, { name: "Studio Nova", slug: "studio-nova", logo: old });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(6500);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const pick = page.getByLabel("Choose store logo");
  const preview = page.locator(".store-logo-preview img");
  const saved = async () => (await call("/api/public/studio-nova")).store.logo;
  async function capture(name) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + "/" + name + viewport.width + ".jpg",
        quality: 84,
        animations: "disabled",
      });
  }
  await page.route("https://images.example.test/**", (route) => {
    const src = route.request().url();
    const body =
      src === old
        ? Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aO3sAAAAASUVORK5CYII=",
            "base64",
          )
        : Buffer.from(new URL(src).pathname.slice(1, -4), "hex");
    return route.fulfill({ contentType: "image/png", body });
  });
  let uploads = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/website/upload") && req.method() === "POST") uploads++;
  });
  await page.goto(web + "/dashboard/settings");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await button("Sign In").click();
  await button("Replace logo").waitFor();
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#5940df";
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = "#107566";
    ctx.fillRect(300, 0, 300, 300);
    ctx.fillStyle = "white";
    ctx.font = "bold 128px sans-serif";
    ctx.fillText("SN", 55, 190);
    return canvas.toDataURL().split(",")[1];
  });
  const file = { name: "mark.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") };
  await pick.setInputFiles({ ...file, buffer: Buffer.from("invalid") });
  await page.getByText(/could not be opened/).waitFor();
  await pick.setInputFiles(file);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await preview.getAttribute("src"), old);
  await pick.setInputFiles(file);
  await button("Fill").click();
  const frame = page.locator(".logo-frame canvas");
  await frame.press("ArrowRight");
  const box = await frame.boundingBox();
  await page.mouse.move(box.x + 5, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 4, box.y + 40, { steps: 10 });
  await page.mouse.up();
  await capture("crop");
  await button("Apply crop").click();
  await button("Edit crop").click();
  await page.getByText("200%").waitFor();
  await button("Apply crop").click();
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelector(".store-logo-preview img")?.naturalWidth === 512);
  // The pan should put the purple half here. Allow small browser color rounding.
  assert.ok(
    await preview.evaluate((img) => {
      const c = document.createElement("canvas");
      const ctx = c.getContext("2d");
      ctx.drawImage(img, -440, -20);
      const [r,g,b]=ctx.getImageData(0, 0, 1, 1).data;
      return Math.abs(r-89)<5 && Math.abs(g-64)<5 && Math.abs(b-223)<5;
    }),
    "Expected the cropped purple region",
  );
  assert.equal(uploads, 0);
  await page.route(
    "**/api/seller/website/upload",
    (r) =>
      r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Upload unavailable"}' }),
    { times: 1 },
  );
  await button("Save changes").click();
  await page.getByText("Upload unavailable").waitFor();
  assert.equal(await saved(), old);
  await button("Edit crop").waitFor();
  await page.route(
    "**/api/store/me",
    (r) => r.fulfill({ status: 409, contentType: "application/json", body: '{"error":"Save conflict"}' }),
    { times: 1 },
  );
  await button("Save changes").click();
  await page.getByText("Save conflict").waitFor();
  await button("Save changes").click();
  await page.getByText("Settings saved").waitFor();
  assert.equal(uploads, 2);
  const url = await saved();
  assert.notEqual(url, old);
  await page.reload();
  await page.waitForFunction(() => document.querySelector(".store-logo-preview img")?.naturalWidth === 512);
  assert.equal(await preview.getAttribute("src"), url);
  await capture("saved-logo");
  await page.goto(web + "/s/studio-nova");
  await page.waitForFunction(() => document.querySelector(".sf-header .sf-mark img")?.naturalWidth === 512);
  await page.goto(web + "/dashboard/settings");
  await button("Remove").click();
  await button("Save changes").click();
  await page.getByText("Settings saved").waitFor();
  assert.equal(await saved(), "");
  console.log(
    "PASS store logo cancel, invalid image, crop pixels, failed upload, conflict retry, refresh, storefront and removal at",
    viewport.width,
  );
};
