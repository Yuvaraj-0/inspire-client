import { expect, it } from "vitest";
import { authDestination } from "@/lib/authDestination";
import { orderMessage, orderPhoto, whatsappLink } from "@/lib/whatsappOrder";
import type { Confirmation } from "@/services/api";

const id = "a".repeat(24);
const receipt: Confirmation = {
  orderId: id, paymentMethod: "cod", status: "pending", guestTrackingKey: "f".repeat(48),
  items: [{ productId: "b".repeat(24), color: "Red", size: "M", quantity: 2, name: "Sun & Sky",
    image: "https://images.example.test/red.jpg", price: 101, lineAmount: 202 }],
  discount: {code:"SAVE", amount:10, subtotal:202}, totalAmount: 192,
};
const address = {name:"Buyer",phone:"9876543210",phone2:"9000000012",email:"",address:"Green Road",
  city:"Chennai",state:"Tamil Nadu",pincode:"600001",landmark:"Park",deliveryInstructions:"Ring bell"};

it("sends delivery and purchased variant details to the store with no guest key or empty email", () => {
  const msg = orderMessage("Shop","https://shop.test","https://platform.test",receipt,address);
  const link = new URL(whatsappLink("919876543210", msg)!.href);
  expect(link.origin + link.pathname).toBe("https://wa.me/919876543210");
  expect(link.searchParams.get("text")).toBe(msg);
  for (const line of ["Buyer", address.phone, address.phone2, "Green Road, Park, Chennai, Tamil Nadu, 600001",
    "Ring bell", "Sun & Sky / Red / M × 2 @ ₹101.00 = ₹202.00", "https://images.example.test/red.jpg",
    "https://shop.test/products/" + receipt.items[0].productId, "https://platform.test/dashboard/orders?order="+id,
    "SAVE", "₹192.00"]) expect(msg).toContain(line);
  expect(msg).not.toContain("Email:");
  expect(msg).not.toContain(receipt.guestTrackingKey);
  expect(orderMessage("Shop","https://shop.test","https://platform.test",receipt,
    {...address,email:"test@example.com"})).toContain("Email: test@example.com");
});

it("keeps oversized messages for manual copy and allows only scoped post-login destinations", () => {
  expect(whatsappLink("919876543210","x".repeat(8000))).toEqual({href:"https://wa.me/919876543210",copyFirst:true});
  expect(whatsappLink("other.com", "test")).toBeNull();
  expect(orderPhoto("javascript:evil()")).toBeUndefined();
  expect(orderPhoto("data:text/plain,hello")).toBeUndefined();
  const route="/dashboard/orders?order="+id;
  expect(authDestination(route)).toBe(route);
  expect(authDestination(route+"&bad=1")).toBe("/");
  expect(authDestination("/s/techie/checkout?via=whatsapp")).toBe("/s/techie/checkout?via=whatsapp");
});
