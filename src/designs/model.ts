export const types = {
  text: "Short text",
  message: "Long message",
  number: "Number",
  date: "Date",
  select: "Single choice",
  multi: "Multiple choices",
  checkbox: "Checkbox",
  font: "Font",
  swatch: "Color swatches",
  photo: "Single photo",
  gallery: "Ordered photos & captions",
};
export type Kind = keyof typeof types;
export type Choice = { id: string; label: string; fee: number; image?: string; font?: string; swatch?: string };
export type Field = {
  id: string;
  label: string;
  type: Kind;
  required: boolean;
  hint: string;
  placeholder: string;
  fee: number;
  min?: number;
  max?: number;
  options: Choice[];
  when?: { field: string; values: string[] };
  ratio: string;
  orientation: string;
  minPixels: number;
  mb: number;
  included: number;
  extra: number;
  captions: boolean;
};
export type Area = {
  id: string;
  field: string;
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  align: "center" | "left" | "right";
  fontField?: string;
  colorField?: string;
};
export type Mockup = { id: string; name: string; image: string; color: string; size: string; zones: Area[] };
export type Config = {
  mode: "required" | "optional" | "off";
  version?: string;
  title: string;
  instructions: string;
  button: string;
  tips: string;
  lead: string;
  example: string;
  badge?: boolean;
  proof: boolean;
  fee: number;
  fields: Field[];
  mockups: Mockup[];
};
export type CustomShop = {
  enabled: boolean;
  title: string;
  instructions: string;
  steps: string;
  lead: string;
  image: string;
  productIds: string[];
};
export type Picture = {
  asset: string;
  caption: string;
  zoom: number;
  x: number;
  y: number;
  rotation: number;
  fit: "cover" | "contain";
};
export type Answers = Record<string, string | string[] | Picture[]>;
export type Photo = { image: string; width: number; height: number; bytes: number };
export type Design = {
  id: string;
  config: Config;
  answers: Answers;
  charges: Charge[];
  total: number;
  variantPrice: number;
  color: string;
  size: string;
  stage?: string;
  history: { stage: string; at: string }[];
  revision: number;
  state: string;
  confirmed: boolean;
  proofAt?: string;
};
export type Charge = { label: string; amount: number };
export const uid = () => crypto.randomUUID();
export const price = (paise: number) =>
  (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const choices = (f: Field) => ["select", "multi", "font", "swatch"].includes(f.type);
export const imageField = (f: Field) => ["photo", "gallery"].includes(f.type);
export const photos = (a: Answers, f: Field): Picture[] => (imageField(f) ? (a[f.id] as Picture[]) || [] : []);
export const values = (a: Answers, f: Field) => [a[f.id] || []].flat() as string[];
export function visible(fields: Field[], a: Answers) {
  const shown = new Set<string>();
  return fields.filter((f) => {
    if (f.when && (!shown.has(f.when.field) || !f.when.values.some((v) => [a[f.when!.field]].flat().includes(v))))
      return false;
    shown.add(f.id);
    return true;
  });
}
export function clean(fields: Field[], a: Answers) {
  const out: Answers = {};
  for (const f of visible(fields, a)) {
    const value = a[f.id],
      v = typeof value === "string" ? value.trim() : value;
    if (v?.length) out[f.id] = v;
  }
  return out;
}
export function fees(c: Config, a: Answers) {
  const charges: Charge[] = [];
  const add = (label: string, amount: number) => {
    if (amount) charges.push({ label, amount });
  };
  add("Personalization", c.fee);
  const active = clean(c.fields, a);
  for (const f of c.fields) {
    if (!active[f.id]) continue;
    add(f.label, f.fee);
    if (imageField(f))
      add(f.label + " · additional photos", Math.max(0, photos(active, f).length - f.included) * f.extra);
    if (choices(f))
      for (const o of f.options) if (values(active, f).includes(o.id)) add(f.label + " · " + o.label, o.fee);
  }
  return charges;
}
export const labelFor = (f: Field, a: Answers) =>
  choices(f)
    ? f.options
        .filter((o) => values(a, f).includes(o.id))
        .map((o) => o.label)
        .join(", ")
    : f.type === "checkbox"
      ? "Yes"
      : String(a[f.id] || "");
export const swap = <T>(arr: T[], i: number, to: number) => {
  const list = [...arr];
  list.splice(to, 0, ...list.splice(i, 1));
  return list;
};
export const option = (label: string, fee = 0): Choice => ({ id: uid(), label, fee });
export function field(type: Kind, label = types[type], props: Partial<Field> = {}): Field {
  const options =
    type === "font"
      ? ["sans-serif", "serif", "cursive", "monospace"].map((font, i) => ({
          ...option(["Modern", "Classic", "Handwriting", "Typewriter"][i]),
          font,
        }))
      : type === "swatch"
        ? ["#1c263a", "#fffffe", "#ec555e"].map((swatch, i) => ({
            ...option(["Ink", "White", "Rose"][i]),
            swatch,
          }))
        : ["select", "multi"].includes(type)
          ? [option("Option 1"), option("Option 2")]
          : [];
  return {
    id: uid(),
    type,
    label,
    required: false,
    hint: "",
    placeholder: "",
    fee: 0,
    options,
    ratio: "free",
    orientation: "any",
    mb: 5,
    included: 1,
    extra: 0,
    minPixels: 0,
    captions: type === "gallery",
    ...(type === "gallery" && { max: 10 }),
    ...props,
  };
}
export const presets = ["T-shirt", "Printed mug", "Gift", "Photo frame", "Album", "Engraving", "Blank"];
export function preset(name: string): Config {
  const pick = (label: string, ...options: string[]) =>
    field("select", label, { options: options.map((s) => option(s)), required: true });
  const side = pick("Print position", "Front", "Back", "Both");
  const upload = (label: string, show?: number[]) =>
    field("photo", label, {
      required: true,
      ...(show && { when: { field: side.id, values: show.map((i) => side.options[i].id) } }),
    });
  const type = field("font", "Lettering style"),
    ink = field("swatch", "Print color");
  const message = field("message", "Your message", { max: 240 });
  const wrap = field("checkbox", "Gift wrapping");
  const layouts: Record<string, Field[]> = {
    "T-shirt": [
      side,
      upload("Front photo", [0, 2]),
      upload("Back photo", [1, 2]),
      field("text", "Printed name", { max: 24 }),
      field("number", "Jersey number", { max: 999 }),
      ink,
    ],
    "Printed mug": [upload("Your photo"), message, type, pick("Print side", "Left", "Right", "Wrap around")],
    Gift: [
      field("text", "Recipient name", { required: true }),
      field("text", "Occasion"),
      field("photo", "Gift photo"),
      wrap,
      { ...message, when: { field: wrap.id, values: ["yes"] } },
    ],
    "Photo frame": [
      pick("Orientation", "Portrait", "Landscape"),
      field("gallery", "Frame photos", { required: true, max: 6 }),
      field("text", "Caption"),
      field("date", "Special date"),
    ],
    Album: [
      upload("Cover photo"),
      field("text", "Album title", { required: true }),
      field("date", "Event date"),
      field("gallery", "Album photos", { max: 19, required: true }),
      pick("Cover finish", "Matte", "Gloss"),
    ],
    Engraving: [
      field("text", "Engraving text", { max: 40, required: true }),
      type,
      pick("Finish", "Brushed", "Polished"),
      pick("Alignment", "Left", "Center", "Right"),
    ],
    Blank: [],
  };
  return {
    mode: "required",
    title: "Make it yours",
    instructions: "",
    tips: "",
    lead: "",
    example: "",
    fee: 0,
    button: "Personalize",
    proof: true,
    fields: layouts[name] || [],
    mockups: [],
  };
}
export const draftPath = (slug: string, product: string) =>
  "/api/public/" + slug + "/products/" + product + "/designs";
export function ratio(f: Field, pic: Picture, p?: Photo) {
  const [w, h] = f.ratio.split(":").map(Number);
  return w / h || (p ? (pic.rotation % 180 ? p.height / p.width : p.width / p.height) : 1);
}
export function photoWarning(f: Field, pic: Picture, p?: Photo) {
  if (!p) return "";
  const [w, h] = pic.rotation % 180 ? [p.height, p.width] : [p.width, p.height];
  if ((f.orientation === "portrait" && w > h) || (f.orientation === "landscape" && h > w))
    return "Rotate to " + f.orientation + " orientation.";
  const r = ratio(f, pic, p);
  const resolution = (pic.fit === "contain" ? Math.min(w, h) : Math.min(w, h, h * r, w / r)) / pic.zoom;
  return resolution < f.minPixels ? "Use a larger photo or zoom out. Minimum " + f.minPixels + " pixels." : "";
}
