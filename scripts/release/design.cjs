const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const sharp = require("node:module").createRequire(
  require("node:path").resolve(__dirname, "../../../server/package.json"),
)("sharp");
module.exports = async function personalization({ api, web, call, newContext, viewport }) {
  const email = "studio@example.test",
    password = randomUUID();
  const { token } = await call("/auth/register", null, { email, password });
  await call("/api/store", token, { name: "Indigo Works", slug: "indigo", whatsapp: "9876543210" });
  await call("/api/billing/development-plan", token, { plan: "premium" });
  const root = web + "/s/indigo";
  const base = await sharp({ create: { width: 680, height: 600, channels: 3, background: "#4f3530" } })
    .composite([
      {
        input: Buffer.from(
          '<svg width="680" height="600"><rect x="18" y="18" width="644" height="564" fill="#d5bb85"/><rect x="24" y="24" width="632" height="552" fill="#fffaf4"/></svg>',
        ),
      },
    ])
    .png()
    .toBuffer();
  const form = new FormData();
  form.set("folder", "about");
  form.set("image", new Blob([base], { type: "image/png" }), "frame.png");
  const upload = await fetch(api + "/api/seller/website/upload", {
    method: "POST",
    body: form,
    headers: { authorization: "Bearer " + token },
  });
  assert.equal(upload.status, 201);
  const { url: image } = await upload.json();
  const p = await call("/api/seller/products", token, {
    name: "Keepsake frame",
    category: "Frames",
    basePrice: 499,
    personalization: {
      mode: "required",
      title: "Your frame",
      mockups: [
        {
          id: "front",
          name: "Frame opening",
          image,
          zones: [
            { id: "photo", field: "image", x: 0.1, y: 0.1, w: 0.8, h: 0.68 },
            { id: "caption", field: "title", x: 0.1, y: 0.81, w: 0.8, h: 0.1 },
          ],
        },
      ],
      lead: "Ready in 3 days",
      fields: [
        { id: "image", type: "photo", label: "Frame photo", fee: 10000, required: true, ratio: "4:3" },
        {
          id: "title",
          type: "text",
          label: "Frame caption",
          required: true,
          fee: 5000,
          hint: "Spelling is printed exactly as entered.",
        },
        {
          id: "side",
          type: "select",
          label: "Orientation",
          options: [
            { id: "p", label: "Portrait" },
            { id: "l", label: "Landscape" },
          ],
        },
      ],
    },
  });
  const admin = await (await newContext({ viewport })).newPage(),
    page = await (await newContext({ viewport })).newPage();
  const button = (tab, name) => tab.getByRole("button", { name, exact: true }).first();
  for (const tab of [page, admin]) {
    tab.setDefaultTimeout(6000);
    tab.on("pageerror", (e) => console.error("Browser exception", e.message.slice(0, 150)));
    tab.on("response", (r) => {
      if (r.status() >= 400) console.log("HTTP", r.status(), new URL(r.url()).pathname);
    });
  }
  const capture = async (tab, key, selector) => {
    await tab.waitForTimeout(170);
    const [full, w] = await tab.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(full <= w + 1, key + " overflow " + full + "/" + w);
    if (process.env.STYLE_CAPTURE)
      await tab
        .locator(selector)
        .first()
        .screenshot({
          animations: "disabled",
          style: "header,.sg-launch,[data-sonner-toaster]{visibility:hidden!important}",
          path: process.env.STYLE_CAPTURE + "/design-" + key + ".png",
        });
  };
  try {
    const link = root + "/products/" + p.id;
    await page.goto(link);
    await page.locator(".pd-designer").first().waitFor();
    if (await button(page, "Reject").isVisible()) await button(page, "Reject").click();
    const tab = page.locator(".pd-designer").first();
    await button(page, "Add to cart").click();
    await page.getByText("Complete Frame photo first.").first().waitFor();
    await tab.getByLabel("Frame caption").fill("First caption");
    await button(page, "Portrait").click();
    const buffer = await sharp({ create: { width: 600, height: 450, channels: 3, background: "#efc994" } })
      .composite([
        {
          input: Buffer.from(
            '<svg width="600" height="450"><circle cx="360" cy="180" r="110" fill="#ef7961"/><path d="M0 390L210 200L420 390L530 260L600 320V450H0Z" fill="#225556"/></svg>',
          ),
        },
      ])
      .png()
      .toBuffer();
    const file = tab.locator("input[type=file]:not([capture])");
    await file.setInputFiles({ name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("invalid") });
    await button(page, "Discard failed selection").click();
    let retry = true;
    await page.route("**/designs/*/assets", (r) => {
      if (retry) {
        retry = false;
        return r.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Try again" }),
        });
      }
      return r.continue();
    });
    await file.setInputFiles({ name: "print.png", mimeType: "image/png", buffer });
    await button(page, "Retry upload").click();
    await tab.locator(".pd-strip canvas").waitFor();
    await button(page, "Rotate photo 1").click();
    await tab.getByLabel("Zoom").press("ArrowRight");
    await button(page, "Landscape").click();
    await tab.getByRole("checkbox").check();
    await capture(page, "buyer", ".pd-designer");
    await button(page, "Add to cart").click();
    await button(page, "Edit design").waitFor();
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /First caption|data:image/);
    await button(page, "Edit design").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Frame caption").fill("A day in Chennai");
    await dialog.locator(".pd-strip canvas").waitFor();
    await dialog.getByRole("checkbox").check();
    await button(page, "Save design changes").click();
    await dialog.waitFor({ state: "hidden" });
    await page.reload();
    await page.getByText("A day in Chennai", { exact: true }).first().waitFor();
    await page.waitForFunction(() => document.querySelector(".pd-cart .pd-canvas")?.width === 680);
    await capture(page, "cart", ".pd-cart");
    const proof = await page
      .locator(".pd-cart .pd-canvas")
      .first()
      .evaluate((c) => c.toDataURL());
    await button(page, "Duplicate design").click();
    await dialog.locator(".pd-strip canvas").waitFor();
    await dialog.getByLabel("Frame caption").fill("Second copy");
    await dialog.getByRole("checkbox").check();
    await button(page, "Add copy to cart").click();
    await dialog.waitFor({ state: "hidden" });
    await page.getByText("Second copy", { exact: true }).first().waitFor();
    await page
      .locator("li")
      .filter({ hasText: "Second copy" })
      .getByRole("button", { name: "Remove", exact: true })
      .first()
      .click();
    await button(page, "Order on WhatsApp").click();
    for (const [name, value] of Object.entries({
      name: "Guest Buyer",
      phone: "9876543210",
      phone2: "9123456789",
      address: "10 Blue Street",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600001",
    }))
      await page.locator("#co-" + name).fill(value);
    await button(page, "Place WhatsApp order").click();
    await page.getByText("Order confirmed", { exact: true }).waitFor();
    const message = new URL(
      await page.getByRole("link", { name: "Open WhatsApp" }).getAttribute("href"),
    ).searchParams.get("text");
    assert.doesNotMatch(message, /Chennai.*Chennai|data:image|First caption|day in Chennai/);
    assert.match(message, /Personalization/i);
    const [order] = await call("/api/seller/orders", token);
    assert.equal(order.totalAmount, 649);
    await admin.goto(web + "/dashboard/orders?order=" + order.id);
    await admin.locator("input[type=email]").fill(email);
    await admin.locator("input[type=password]").fill(password);
    await button(admin, "Sign In").click();
    await admin.locator(".pd-job summary").first().click();
    if (await button(admin, "Reject").isVisible()) await button(admin, "Reject").click();
    await admin.getByText("A day in Chennai", { exact: true }).first().waitFor();
    await button(admin, "Mark in production").click();
    await button(admin, "Mark ready to pack").waitFor();
    await button(admin, "Download preview").waitFor();
    await capture(admin, "job", ".pd-job");
    assert.ok(
      await admin.locator(".pd-job .pd-canvas").evaluate((c, expected) => c.toDataURL() === expected, proof),
      "Seller must see identical proof pixels",
    );
    const download = admin.waitForEvent("download");
    await button(admin, "Download original artwork #1").click();
    assert.match((await download).suggestedFilename(), /line-1.*01.png$/);
    await admin.goto(web + "/dashboard/products?edit=" + p.id);
    await admin.getByLabel("Section title").fill("Build your frame");
    await admin.getByText("Reuse, copy or reset a form", { exact: true }).first().click();
    await admin.getByLabel("Preset name").fill("Frame preset");
    await button(admin, "Save as reusable preset").click();
    await button(admin, "Use Frame preset").waitFor();
    await admin.getByText("Reuse, copy or reset a form", { exact: true }).first().click();
    await button(admin, "Preview as customer").click();
    const sample = admin.locator(".pd-builder .pd-designer");
    await sample
      .locator("input[type=file]")
      .first()
      .setInputFiles({ name: "sample.png", mimeType: "image/png", buffer });
    await sample.getByLabel("Frame caption").fill("Your message");
    await sample.locator(".pd-strip canvas").first().waitFor();
    assert.equal((await call("/api/seller/orders", token)).length, 1);
    await capture(admin, "builder", ".pd-builder");
    await button(admin, "Save product").click();
    await admin.locator(".pd-builder").waitFor({ state: "hidden" });
    await admin.goto(web + "/dashboard/website");
    await button(admin, "Personalized products").click();
    await admin.getByLabel("Edit product or presets").selectOption(p.id);
    await admin.getByLabel("Section title").waitFor();
    assert.equal(await admin.getByLabel("Section title").inputValue(), "Build your frame");
    console.log("PASS seller editors, proof, cart edit, WhatsApp, seller fulfillment");
    const initial = await call("/api/seller/website", token);
    let revision = initial.revision;
    for (const { id } of initial.catalog) {
      await call("/api/seller/website/publish", token, {
        revision: revision++,
        draft: { template: id, customShop: { enabled: true, title: "Made just for you", productIds: [p.id] } },
      });
      await page.goto(link);
      await page.locator(".pd-designer").first().waitFor();
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(70);
        const bounds = await page
          .locator(".pd-designer")
          .first()
          .evaluate((el) => [document.documentElement.scrollWidth, innerWidth, el.scrollWidth, el.clientWidth]);
        assert.ok(bounds[0] <= width + 1 && bounds[2] <= bounds[3] + 1, id + " overflow " + bounds);
        await button(page, "Landscape").focus();
        await page.keyboard.press("Space");
        if (id === initial.catalog[0].id && width === 390) await capture(page, "mobile", ".pd-designer");
      }
      console.log("PASS template", id);
    }
    assert.equal(initial.catalog.length, 17);
    await page.goto(root);
    await page.getByText("Made just for you").first().waitFor();
    const album = await call("/api/seller/products", token, {
      name: "Photo book",
      category: "Albums",
      basePrice: 800,
      personalization: {
        mode: "required",
        title: "Build an album",
        fields: [
          {
            id: "pages",
            type: "gallery",
            label: "Pages",
            captions: true,
            required: true,
            min: 2,
            max: 5,
            included: 1,
            extra: 2500,
          },
        ],
      },
    });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(root + "/products/" + album.id);
    let uploads = 0;
    await page.route("**/designs/*/assets", (r) => {
      if (++uploads === 2)
        return r.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Retry this page" }),
        });
      return r.continue();
    });
    await file.setInputFiles(
      [buffer, base].map((buffer, i) => ({ name: "photo-" + i + ".png", mimeType: "image/png", buffer })),
    );
    await button(page, "Retry upload").click();
    await tab.locator(".pd-strip canvas").nth(1).waitFor();
    assert.equal(uploads, 3);
    await tab.getByLabel("Caption 1").fill("Sunset");
    await tab.getByLabel("Caption 2").fill("Cover");
    await button(page, "Move photo 2 earlier").click();
    assert.equal(await tab.getByLabel("Caption 1").inputValue(), "Cover");
    await tab.getByRole("checkbox").check();
    await capture(page, "album", ".pd-designer");
    await button(page, "Add to cart").click();
    await page.getByText("1 · Cover", { exact: true }).first().waitFor();
    await button(page, "Order on WhatsApp").click();
    for (const [name, value] of Object.entries({
      name: "Test Album",
      phone: "9876543210",
      phone2: "9123456789",
      address: "12 Street",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600001",
    })) {
      await page.locator("#co-" + name).fill(value);
    }
    await button(page, "Place WhatsApp order").click();
    await page.getByText("Order confirmed", { exact: true }).waitFor();
    const albumOrder = (await call("/api/seller/orders", token)).find((o) => o.items[0].productId === album.id);
    assert.equal(albumOrder.totalAmount, 825);
    const jobPath = "/api/seller/orders/" + albumOrder.id + "/items/" + albumOrder.items[0]._id + "/design";
    const job = await call(jobPath, token);
    assert.deepEqual(
      job.answers.pages.map((p) => p.caption),
      ["Cover", "Sunset"],
    );
    for (const [i, page] of job.answers.pages.entries()) {
      const src = await call(jobPath + "/assets/" + page.asset + "?download=1", token);
      assert.equal(src.width, [680, 600][i]);
    }
    console.log(
      "PASS album multi-upload, retry only failed image, reorder, per-photo price and full-resolution originals",
    );
  } catch (e) {
    for (const t of [admin, page])
      console.error(new URL(t.url()).pathname, (await t.locator("body").innerText()).slice(-480));
    throw e;
  }
};
