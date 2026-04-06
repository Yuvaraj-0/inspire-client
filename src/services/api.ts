const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";


// Helper: get JWT from localStorage
function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("token");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

// Helper: get auth header only (no Content-Type, for FormData)
function getAuthOnly(): HeadersInit {
  const token = localStorage.getItem("token");
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export interface SizeVariant {
  size: string;
  stock: number;
  price: number;
}

export interface ColorVariant {
  color: string;
  colorHex: string;
  images: string[];
  sizes: SizeVariant[];
}

export interface ApiProduct {
  id: string;
  name: string;
  category: string;
  description: string;
  basePrice: number;
  images: string[];
  variants: ColorVariant[];
}

export interface ApiCategory {
  id: string;
  name: string;
}

export interface ApiAnalytics {
  totalProducts: number;
  totalCategories: number;
  totalOrders: number;
  totalStock: number;
  productsPerCategory: { category: string; count: number }[];
  stockDistribution: { name: string; value: number }[];
}

export interface CartItemApi {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  size: string;
  color: string;
}

export interface ApiCart {
  userId: string;
  items: CartItemApi[];
}

export interface ApiOrder {
  id: string;
  userId: {
    _id: string;
    name: string;
    email: string;
  } | string;
  items: CartItemApi[];
  totalAmount: number;
  paymentId?: string;
  razorpayOrderId?: string;
  status: 'pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  address: {
    name: string;
    address: string;
    city: string;
    pincode: string;
    landmark?: string;
    phone1: string;
    phone2?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ApiContactMessage {
  _id: string; // Wait, actually standard returned `_id` is fine, but I'll map it to `id` if possible, but let's just use `_id` or let's see what Mongoose returns: it returns `_id` unless transformed. Let's just type it with `_id`.
  firstName: string;
  lastName: string;
  email: string;
  message: string;
  createdAt: string;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    // Try to extract clean error message from JSON like {"error":"..."}
    try {
      const json = JSON.parse(text);
      throw new Error(json.error || json.message || text);
    } catch (e) {
      if (e instanceof SyntaxError) throw new Error(text);
      throw e;
    }
  }
  return res.json();
}

// ─── Products ────────────────────────────────────────────
export const getProducts = (category?: string) => {
  const query = category ? `?category=${category}` : "";
  return request<ApiProduct[]>(`/products${query}`);
};

export const getProductById = (id: string) => request<ApiProduct>(`/products/${id}`);

export async function createProduct(formData: FormData): Promise<ApiProduct> {
  const res = await fetch(`${API_BASE}/products`, {
    method: "POST",
    headers: getAuthOnly(),
    body: formData,
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(msg || `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function updateProduct(id: string, formData: FormData): Promise<ApiProduct> {
  const res = await fetch(`${API_BASE}/products/${id}`, {
    method: "PUT",
    headers: getAuthOnly(),
    body: formData,
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(msg || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const deleteProduct = (id: string) =>
  request<void>(`/products/${id}`, { method: "DELETE" });

// ─── Categories ──────────────────────────────────────────
export const getCategories = () => request<ApiCategory[]>("/categories");
export const createCategory = (name: string) =>
  request<ApiCategory>("/categories", { method: "POST", body: JSON.stringify({ name }) });

// ─── Analytics ───────────────────────────────────────────
export const getAnalytics = () => request<ApiAnalytics>("/analytics");

// ─── Contact Messages ────────────────────────────────────
export const getContactMessages = () => request<ApiContactMessage[]>("/contact/messages");

// ─── Cart ────────────────────────────────────────────────
export const getCartApi = (userId: string) =>
  request<ApiCart>(`/cart/${userId}`);

export const addToCartApi = (item: CartItemApi) =>
  request<ApiCart>("/cart/add", { method: "POST", body: JSON.stringify(item) });

export const updateCartApi = (data: { productId: string; size: string; color?: string; quantity: number }) =>
  request<ApiCart>("/cart/update", { method: "PUT", body: JSON.stringify(data) });

export const removeFromCartApi = (data: { productId: string; size: string; color?: string }) =>
  request<ApiCart>("/cart/remove", { method: "DELETE", body: JSON.stringify(data) });

export const syncCartApi = (items: CartItemApi[]) =>
  request<ApiCart>("/cart/sync", { method: "POST", body: JSON.stringify({ items }) });

export const clearCartApi = () =>
  request<{ message: string }>("/cart/clear", { method: "DELETE" });

// ─── Checkout ────────────────────────────────────────────
export const createCheckoutOrder = (data: { items: CartItemApi[]; totalAmount: number; addressDetails: Record<string, string> }) =>
  request<{ id: string; amount: number; currency: string }>("/checkout", { method: "POST", body: JSON.stringify(data) });

export const verifyPayment = (data: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  items: CartItemApi[];
  totalAmount: number;
  addressDetails: Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
}) => request<{ success: boolean; order: any }>("/verify-payment", { method: "POST", body: JSON.stringify(data) });

// ─── Orders ────────────────────────────────────────────────
export const getMyOrders = () => request<ApiOrder[]>("/orders/my-orders");

// ─── Admin Orders ──────────────────────────────────────────
export const getAdminOrders = () => request<ApiOrder[]>("/orders");
export const updateOrderStatus = (id: string, status: ApiOrder['status']) =>
  request<ApiOrder>(`/orders/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
