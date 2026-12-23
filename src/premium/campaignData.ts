export const types = ["Announcement", "Homepage", "Festival", "Countdown", "Rotating", "Coupon"];
export const presets = [
  {
    name: "Flash sale",
    heading: "Flash sale",
    description: "Shop our limited-time picks before the clock runs out.",
    type: "Countdown",
    background: "#4423b8",
  },
  {
    name: "Diwali sale",
    heading: "Diwali glow",
    description: "Discover festive favourites for you and yours.",
    type: "Festival",
    background: "#851843",
  },
  {
    name: "New collection launch",
    heading: "New arrivals",
    description: "Take a first look at our latest collection.",
    type: "Homepage",
    background: "#005852",
  },
  {
    name: "Weekend sale",
    heading: "Weekend picks",
    description: "Our favourite finds for the weekend.",
    type: "Coupon",
    background: "#a62b11",
  },
  {
    name: "Summer sale",
    heading: "Hello, summer",
    description: "Fresh colours and sunny-day essentials.",
    type: "Homepage",
    background: "#0c519e",
  },
  {
    name: "Christmas sale",
    heading: "Christmas gifts",
    description: "A little something for everyone on your list.",
    type: "Homepage",
    background: "#962039",
  },
  {
    name: "Pongal sale",
    heading: "Happy Pongal",
    description: "Celebrate the harvest with our festive selection.",
    type: "Festival",
    background: "#88400b",
  },
  {
    name: "New Year sale",
    heading: "New Year sale",
    description: "Start the year with something new.",
    type: "Countdown",
    background: "#242454",
  },
  {
    name: "Independence Day sale",
    heading: "Independence Day",
    description: "Explore the special collection.",
    type: "Homepage",
    background: "#114f38",
  },
];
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

export function campaignStatus(c: Campaign, now: number) {
  if (Date.parse(c.end) <= now) return "Expired";
  if (!c.visible) return "Paused";
  return Date.parse(c.start) > now ? "Scheduled" : "Published";
}
