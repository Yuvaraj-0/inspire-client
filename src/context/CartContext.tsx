import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useAuth } from "./AuthContext";
import {
  getCartApi,
  addToCartApi,
  updateCartApi,
  removeFromCartApi,
  syncCartApi,
  clearCartApi,
  type CartItemApi,
} from "@/services/api";

export interface CartItem {
  product: {
    id: string; 
    name: string; 
    basePrice: number;
    image: string; 
    category: string; 
    description: string;
  };
  color: string;
  size: string;
  quantity: number;
  price: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeFromCart: (productId: string, color: string, size: string) => void;
  updateQuantity: (productId: string, color: string, size: string, delta: number) => void;
  clearCart: () => void;
  totalPrice: number;
  totalItems: number;
}

const CART_KEY = "nextlevell_cart";

const CartContext = createContext<CartContextType | undefined>(undefined);

function toStorage(items: CartItem[]): string {
  return JSON.stringify(items);
}

function fromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CartItem[];
  } catch {
    return [];
  }
}

function toApiItem(item: CartItem): CartItemApi {
  return {
    productId: item.product.id,
    name: item.product.name,
    price: item.price,
    quantity: item.quantity,
    image: item.product.image,
    size: item.size,
    color: item.color,
  };
}

function fromApiItems(apiItems: CartItemApi[]): CartItem[] {
  return apiItems.map((a) => ({
    product: {
      id: a.productId,
      name: a.name,
      basePrice: a.price,
      image: a.image || "",
      category: "",
      description: ""
    },
    color: a.color || "",
    size: a.size || "",
    quantity: a.quantity,
    price: a.price,
  }));
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { user, token } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const isLoggedIn = !!user && !!token;
  const userId = user?.id;

  useEffect(() => {
    if (isLoggedIn && userId) {
      const localItems = fromStorage();
      if (localItems.length > 0) {
        syncCartApi(localItems.map(toApiItem))
          .then((cart) => {
            setItems(fromApiItems(cart.items));
            localStorage.removeItem(CART_KEY);
          })
          .catch(() => {
            getCartApi(userId)
              .then((cart) => setItems(fromApiItems(cart.items)))
              .catch(() => setItems(localItems));
          })
          .finally(() => setLoaded(true));
      } else {
        getCartApi(userId)
          .then((cart) => setItems(fromApiItems(cart.items)))
          .catch(() => setItems([]))
          .finally(() => setLoaded(true));
      }
    } else if (!isLoggedIn) {
      setItems(fromStorage());
      setLoaded(true);
    }
  }, [isLoggedIn, userId]);

  useEffect(() => {
    if (loaded && !isLoggedIn) {
      localStorage.setItem(CART_KEY, toStorage(items));
    }
  }, [items, isLoggedIn, loaded]);

  const addToCart = useCallback(
    (itemProps: Omit<CartItem, "quantity">, quantity = 1) => {
      setItems((prev) => {
        const existing = prev.find(
          (i) => i.product.id === itemProps.product.id && i.size === itemProps.size && i.color === itemProps.color
        );
        if (existing) {
          return prev.map((i) =>
            i.product.id === itemProps.product.id && i.size === itemProps.size && i.color === itemProps.color
              ? { ...i, quantity: i.quantity + quantity }
              : i
          );
        }
        return [...prev, { ...itemProps, quantity }];
      });

      if (isLoggedIn) {
        addToCartApi({
          productId: itemProps.product.id,
          name: itemProps.product.name,
          color: itemProps.color,
          size: itemProps.size,
          price: itemProps.price,
          image: itemProps.product.image,
          quantity,
        }).catch(console.error);
      }
    },
    [isLoggedIn]
  );

  const removeFromCart = useCallback(
    (productId: string, color: string, size: string) => {
      setItems((prev) =>
        prev.filter((i) => !(i.product.id === productId && i.size === size && i.color === color))
      );

      if (isLoggedIn) {
        removeFromCartApi({ productId, size, color }).catch(console.error); 
      }
    },
    [isLoggedIn]
  );

  const updateQuantity = useCallback(
    (productId: string, color: string, size: string, delta: number) => {
      setItems((prev) => {
        const item = prev.find(
          (i) => i.product.id === productId && i.size === size && i.color === color
        );
        if (!item) return prev;

        const newQty = Math.max(0, item.quantity + delta);

        if (newQty === 0) {
          if (isLoggedIn) {
            removeFromCartApi({ productId, size, color }).catch(console.error);
          }
          return prev.filter(
            (i) => !(i.product.id === productId && i.size === size && i.color === color)
          );
        }

        if (isLoggedIn) {
          updateCartApi({ productId, size, color, quantity: newQty }).catch(
            console.error
          );
        }

        return prev.map((i) =>
          i.product.id === productId && i.size === size && i.color === color
            ? { ...i, quantity: newQty }
            : i
        );
      });
    },
    [isLoggedIn]
  );

  const clearCart = useCallback(() => {
    setItems([]);
    localStorage.removeItem(CART_KEY);
    if (isLoggedIn) {
      clearCartApi().catch(console.error);
    }
  }, [isLoggedIn]);

  const totalPrice = items.reduce(
    (sum, i) => sum + i.price * i.quantity,
    0
  );

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalPrice,
        totalItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
