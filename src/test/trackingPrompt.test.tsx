import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import TrackingPrompt from "@/pages/storefront/TrackingPrompt";
import { pendingTracking, rememberTracking } from "@/pages/storefront/account/trackingHandoff";

vi.mock("@/pages/storefront/Storefront", () => ({
  useShop: () => ({ root: "/s/field", store: { id: "field" } }),
}));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
const domain = vi.hoisted(() => ({ customHost: false }));
vi.mock("@/lib/domain", () => domain);
vi.mock("@/pages/storefront/DomainRouter", () => ({
  useMapping: () => ({ data: { platform: "https://techvstore.vercel.app" } }),
}));

const id = "c".repeat(24);
const receiptKey = "b".repeat(48);
function Receipt({ whatsapp }: { whatsapp: boolean }) {
  const location = useLocation();
  if (location.pathname === "/signin") return <p>{location.pathname + location.search + location.hash}</p>;
  return <TrackingPrompt {...{id,receiptKey,whatsapp}}/>;
}

afterEach(() => {
  domain.customHost = false;
  vi.restoreAllMocks();
  sessionStorage.clear();
});

it("closing the prompt warns the guest and sign-in carries only an internal order path", () => {
  render(<MemoryRouter><Receipt whatsapp={false}/></MemoryRouter>);
  fireEvent.click(screen.getByRole("button",{name:"Close"}));
  expect(screen.getByRole("dialog",{name:"Continue as a guest?"})).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Sign in to track"}));
  expect(screen.getByText("/signin?returnTo=/s/field/account/orders/" + id + "/track")).toBeInTheDocument();
  expect(pendingTracking("field",id)).toBe(receiptKey);
  expect(pendingTracking("unrelated",id)).toBeNull();
  expect(pendingTracking("field","unrelated")).toBeNull();
});

it("expires an unused receipt and refuses invalid keys", () => {
  expect(rememberTracking("field",id,"invalid")).toBe(false);
  expect(rememberTracking("field",id,receiptKey)).toBe(true);
  vi.spyOn(Date,"now").mockReturnValue(Date.now() + 21 * 60_000);
  expect(pendingTracking("field",id)).toBeNull();
  expect(sessionStorage.getItem("guest-tracking-handoff")).toBeNull();
});

it.each([false,true])("keeps the WhatsApp receipt open while tracking opens on the platform (custom domain %s)", custom => {
  domain.customHost = custom;
  render(<MemoryRouter><Receipt whatsapp/></MemoryRouter>);
  const link = screen.getByRole("link",{name:"Sign in to track"});
  expect(link).toHaveAttribute("target","_blank");
  expect(link).toHaveAttribute("rel","noreferrer");
  expect(link).toHaveAttribute("href",(custom ? "https://techvstore.vercel.app" : "") + "/s/field/track/" + id + "?save=1#" + receiptKey);
  expect(screen.getByText(/send your order to the seller on WhatsApp/)).toBeInTheDocument();
});
