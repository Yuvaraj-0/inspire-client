import { afterEach, describe, expect, it, vi } from "vitest";
import service from "../../storefront-host/api/storefront.js";

const store = "https://techvstore.vercel.app";
const api = "https://inspire-server-staging-hjn5.onrender.com";

function call(path: string, init?: RequestInit, site = store) {
  return service.fetch(new Request(site + "/api/storefront?path=" + encodeURIComponent(path), init));
}

describe("Vercel customer API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps requests on the store and forwards the exact search to Render", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ products: [] }, { headers: { "set-cookie": "ignored" } }),
    );
    vi.stubGlobal("fetch", send);
    const res = await call("/api/public/techie/account/orders?page=1&limit=10", {
      headers: { authorization: "Bearer example", cookie: "ignored", "x-forwarded-host": "ignored" },
    });
    expect(res.status).toBe(200);
    expect(String(send.mock.calls[0][0])).toBe(api + "/api/public/techie/account/orders?page=1&limit=10");
    const options = send.mock.calls[0][1] as RequestInit;
    const headers = new Headers(options.headers);
    expect(headers.get("authorization")).toBe("Bearer example");
    expect(headers.has("x-forwarded-host")).toBe(false);
    expect(headers.has("cookie")).toBe(false);
    expect(options.redirect).toBe("error");
    expect(res.headers.has("set-cookie")).toBe(false);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("forwards private return sessions only to the scoped guest routes", async () => {
    const send=vi.fn(async (_url:URL, _init:RequestInit)=>Response.json({}));
    vi.stubGlobal("fetch",send);
    const auth="Return "+"a".repeat(64);
    const path="/api/public/techie/orders/"+"1".repeat(24);
    for(const end of ["/returns","/tracking"]){
      await call(path+end,{headers:{authorization:auth}});
      expect(new Headers(send.mock.calls.at(-1)?.[1].headers).get("authorization")).toBe(end==="/returns"?auth:null);
    }
  });

  it("rejects other origins, untrusted destinations and private APIs before sending anything", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    for (const path of ["/api/seller/products", "/api/store/me", "/api/super-admin", "/auth/google", "//outside.example",
      "/api/public/techie/../../seller", "/api/public/techie/%2e%2e", "/api/public/techie/a%2Fb", "https://outside.example"]) {
      expect((await call(path)).status).toBe(404);
    }
    expect((await call("/auth/login", {method:"POST"})).status).toBe(403);
    expect((await call("/auth/login", { method:"POST", headers:{origin:"https://other.example"} })).status).toBe(403);
    expect((await call("/auth/providers", {}, "https://seller.example")).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it("preserves the request body and status of one customer request", async () => {
    const body = JSON.stringify({items:[]});
    vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
      expect(String(url)).toBe(api + "/api/public/techie/checkout/quote");
      expect(init.method).toBe("POST");
      expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe(body);
      return Response.json({ error: "Empty cart" }, { status:400 });
    });
    const res = await call("/api/public/techie/checkout/quote", {
      method:"POST", headers:{ origin:store, "content-type":"application/json" }, body,
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({error:"Empty cart"});
  });

  it("reports sign-in downtime without retrying a password submission", async () => {
    const send = vi.fn().mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    vi.stubGlobal("fetch", send);
    const res = await call("/auth/login", {
      method: "POST", headers: { origin: store, "content-type": "application/json" }, body: "{}",
    });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/sign-in service/);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("does not relay upstream HTML or private error details", async () => {
    vi.stubGlobal("fetch", async () => new Response("private"));
    expect((await call("/api/public/techie")).status).toBe(502);
    vi.stubGlobal("fetch", async () => { throw Error("private"); });
    const res = await call("/auth/providers");
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain("private");
  });
});
