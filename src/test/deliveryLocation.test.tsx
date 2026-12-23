import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import DeliveryLocation from "@/pages/storefront/DeliveryLocation";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const location = { coords: { latitude: 13.0827, longitude: 80.2707, accuracy: 15 } };
const local = {
  countryCode: "IN",
  city: "Chennai",
  locality: "Royapettah",
  principalSubdivision: "Tamil Nadu",
  postcode: "600 014",
};
function setup(data: unknown, hasAddress = false) {
  const apply = vi.fn();
  const locate = vi.fn((found) => found(location));
  const lookup = vi.fn(async () => Response.json(data));
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: locate } });
  vi.stubGlobal("fetch", lookup);
  const view = render(<DeliveryLocation hasAddress={hasAddress} apply={apply} />);
  const click = () => fireEvent.click(screen.getByRole("button", { name: "Use my current location" }));
  return { view, locate, lookup, click, apply };
}

it("requests permission on click and passes only editable delivery fields to checkout", async () => {
  const { click, locate, lookup, apply } = setup(local);
  expect(locate).not.toHaveBeenCalled();
  expect(lookup).not.toHaveBeenCalled();
  click();
  await waitFor(() => expect(apply).toHaveBeenCalledTimes(1));
  expect(apply).toHaveBeenCalledWith({ city: "Chennai", state: "Tamil Nadu", pincode: "600014" });
  expect(lookup).toHaveBeenCalledWith(
    expect.stringContaining("https://api.bigdatacloud.net/"),
    expect.objectContaining({ referrerPolicy: "no-referrer", credentials: "omit", cache: "no-store" }),
  );
});

it("asks before replacing an existing delivery address and leaves missing PIN codes blank", async () => {
  const { click, apply } = setup({ ...local, postcode: "invalid" }, true);
  click();
  const use = await screen.findByRole("button", { name: "Use this area" });
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(use);
  expect(apply).toHaveBeenCalledWith({ city: "Chennai", state: "Tamil Nadu", pincode: "" });
});

it("does not send coordinates after the checkout unmounts during a permission request", () => {
  const { click, locate, lookup, view } = setup(local);
  locate.mockImplementationOnce(() => {});
  click();
  view.unmount();
  locate.mock.calls[0][0](location);
  expect(lookup).not.toHaveBeenCalled();
});

it("keeps manual entry available for inaccurate results and provider errors", async () => {
  const { click, lookup, apply, locate } = setup(local);
  locate.mockImplementationOnce((found) => found({ coords: { ...location.coords, accuracy: 10000 } }));
  click();
  await screen.findByText(/couldn’t identify/i);
  expect(lookup).not.toHaveBeenCalled();
  lookup.mockRejectedValueOnce(new Error("sensitive provider message"));
  click();
  await screen.findByText(/try again or enter/i);
  expect(screen.queryByText(/sensitive provider/)).toBeNull();
  expect(apply).not.toHaveBeenCalled();
});
