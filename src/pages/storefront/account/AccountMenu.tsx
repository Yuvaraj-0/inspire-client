import { links, useSignOut } from "./navigation";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { CircleUserRound, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { authPage } from "@/lib/authDestination";
import { useShop } from "../Storefront";
import { initials, useProfile, type Profile } from "./data";
import "./menu.css";

export function Face({ person, image = person?.avatar }: { person?: Profile; image?: string }) {
  const { user } = useAuth();
  return (
    <span className="ca-face" aria-hidden>
      {image ? <img src={image} alt="" /> : initials(person?.name || user?.email || "")}
    </span>
  );
}

export function AccountMenu() {
  const { user, resumeSession } = useAuth();
  const profile = useProfile();
  const signOut = useSignOut();
  const cache = useQueryClient();
  const { root } = useShop();
  const path = root + "/account";
  const checkout = useLocation().pathname === root + "/checkout";
  useEffect(() => {
    const clear = () => cache.removeQueries({ queryKey: ["customer"] });
    const sync = (event: StorageEvent) => {
      if (event.key === "token" || event.key === null) {
        clear();
        sessionStorage.removeItem("store-checkout-sign-in");
        sessionStorage.removeItem("guest-tracking-handoff");
        // WhatsApp customers sign in on a separate tab. Keep their unsent
        // message on the receipt. Sign-out and account switches still reload.
        if (checkout && !user && event.key === "token" && !event.oldValue && event.newValue &&
            resumeSession && document.getElementById("receipt-tracking")) {
          resumeSession();
          return;
        }
        location.reload();
      }
    };
    window.addEventListener("account-signout", clear);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("account-signout", clear);
      window.removeEventListener("storage", sync);
    };
  }, [cache, checkout, user, resumeSession]);
  if (!user)
    return (
      <Link
        aria-label="Customer sign in"
        className="ca-trigger"
        onClick={() => {
          if (checkout) window.dispatchEvent(new Event("checkout-sign-in"));
        }}
        to={authPage("/signin", checkout ? root + "/checkout" : path)}
      >
        <CircleUserRound size={22} />
      </Link>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="ca-trigger" aria-label="Customer menu">
        <Face person={profile.data} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-2 rounded-xl shadow-xl">
        <div className="p-3 border-b mb-1 break-words">
          <b>{profile.data?.name || "My account"}</b>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        {links.map(([to, label, Icon]) => (
          <DropdownMenuItem key={to} asChild>
            <Link className="gap-3 min-h-11 cursor-pointer" to={path + to}>
              <Icon size={17} />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem className="gap-3 min-h-11 cursor-pointer" onSelect={signOut}>
          <LogOut size={17} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
