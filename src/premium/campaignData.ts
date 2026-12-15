export const presets = [
  "Diwali sale",
  "Pongal sale",
  "Christmas sale",
  "New Year sale",
  "Independence Day sale",
  "Weekend sale",
  "Summer sale",
  "Flash sale",
  "New collection launch",
];
export const types = ["Announcement", "Homepage", "Festival", "Countdown", "Rotating", "Coupon"];
export function blankCampaign() {
  return {
    name: "",
    heading: "",
    description: "",
    image: "",
    mobile: "",
    background: "#352269",
    color: "#ffffff",
    button: "Shop now",
    destination: "/products",
    code: "",
    priority: 1,
    start: new Date().toISOString(),
    end: new Date(Date.now() + 86400000).toISOString(),
    zone: "Asia/Kolkata",
    visible: false,
    dismissible: true,
    type: "Festival",
  };
}
export type Campaign = ReturnType<typeof blankCampaign> & { _id?: string; updatedAt?: string };
