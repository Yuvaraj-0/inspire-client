import { startTransition } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutGrid, MapPin, Package, Settings, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useShop } from "../Storefront";
export const links = [
  ["", "My account", LayoutGrid],
  ["/profile", "My profile", UserRound],
  ["/orders", "My orders", Package],
  ["/addresses", "Saved addresses", MapPin],
  ["/settings", "Account settings", Settings],
] as const;

export function useSignOut() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { root } = useShop();
  return () => {
    // Keep the signed-out state and storefront navigation in the same React transition.
    startTransition(() => {
      logout();
      navigate(root, { replace: true });
    });
  };
}
