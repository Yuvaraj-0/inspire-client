import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { Banner } from "@/premium/Campaign";
import { blankCampaign, campaignStatus, presets } from "@/premium/campaignData";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("changes status at the exact start and end time and keeps defaults unpublished", () => {
  const item = blankCampaign();
  const start = Date.parse(item.start);
  expect(campaignStatus(item, start)).toBe("Paused");
  item.visible = true;
  expect(campaignStatus(item, start - 1)).toBe("Scheduled");
  expect(campaignStatus(item, start)).toBe("Published");
  expect(campaignStatus(item, Date.parse(item.end))).toBe("Expired");
});

it("keeps shopping inside the current store and copies the exact seller coupon", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const item = { ...blankCampaign(), ...presets[0], code: "DIWALI10" };
  const close = vi.fn();
  render(
    <MemoryRouter>
      <Banner c={item} root="/s/techie" now={Date.parse(item.end) - 61000} close={close} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Shop now" })).toHaveAttribute("href", "/s/techie/products");
  expect(screen.getByRole("timer")).toHaveTextContent("00hr01min01sec");
  fireEvent.click(screen.getByRole("button", { name: "Copy coupon DIWALI10" }));
  await screen.findByText("Copied");
  expect(writeText).toHaveBeenCalledWith("DIWALI10");
  fireEvent.click(screen.getByRole("button", { name: "Dismiss promotion" }));
  expect(close).toHaveBeenCalledTimes(1);
});
