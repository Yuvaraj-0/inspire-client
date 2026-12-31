import { describe, it, expect } from "vitest";
import { fees, preset, presets, visible, clean, field, swap, photoWarning, type Picture } from "@/designs/model";
import { lineKey } from "@/pages/storefront/Storefront";

describe("Personalized products", () => {
  it("uses unique stable question IDs, even for copies and presets", () => {
    const ids = presets.flatMap((p) => preset(p).fields.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(preset("Blank").fields).toEqual([]);
  });
  it("keeps hidden gift answers and charges out of the saved design", () => {
    const gift = preset("Gift"),
      [, , , wrap, message] = gift.fields;
    wrap.fee = 2500;
    message.fee = 100;
    const a = { [wrap.id]: "yes", [message.id]: "For Amma" };
    expect(fees(gift, a).map((r) => r.amount)).toEqual([2500, 100]);
    const off = { ...a, [wrap.id]: "" };
    expect(clean(gift.fields, off)).toEqual({});
    expect(fees(gift, off)).toEqual([]);
  });
  it("uses front and back rules, supports Tamil and preserves leading zeros", () => {
    const { fields } = preset("T-shirt");
    const [side, front, back, name, number] = fields;
    const a = { [side.id]: side.options[0].id, [name.id]: "வணக்கம்", [number.id]: "07" };
    expect(visible(fields, a)).toContain(front);
    expect(visible(fields, a)).not.toContain(back);
    expect(clean(fields, a)).toEqual(a);
  });
  it("keeps captions in order and charges per additional image", () => {
    const c = preset("Blank"),
      f = field("gallery", "Album", { extra: 1250, included: 1 });
    c.fields = [f];
    const pic: Picture = { asset: "one", caption: "First", x: 0.5, y: 0.5, zoom: 1, rotation: 0, fit: "cover" };
    const list = swap([pic, { ...pic, asset: "two", caption: "Second" }], 0, 1);
    expect(list[1]).toEqual(pic);
    expect(fees(c, { [f.id]: list })[0].amount).toBe(1250);
    f.minPixels = 300;
    expect(photoWarning(f, { ...pic, zoom: 2 }, { image: "", width: 400, height: 400, bytes: 45 })).toContain(
      "300",
    );
  });
  it("separates plain, edited and duplicate designs using the same variant", () => {
    const line = { productId: "x", size: "M", color: "Blue" };
    const keys = [lineKey(line), ...["first", "second"].map((designId) => lineKey({ ...line, designId }))];
    expect(new Set(keys).size).toBe(3);
    expect(keys[0]).toBe(JSON.stringify(["x", "Blue", "M"]));
  });
});
