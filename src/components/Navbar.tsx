import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X, ShoppingBag, User, LogOut, Shield } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import logoImg from "@/assets/logo.ico";

const navLinks = [
  { label: "Home", href: "/#home" },
  { label: "About Us", href: "/#about-us" },
  { label: "Shop All", href: "/shop" },
  { label: "Contact", href: "/#contact" },
];

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { totalItems } = useCart();
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b border-border">
      <div className="flex items-center justify-between px-6 md:px-12 lg:px-20 py-4">
        <Link
          to="/"
          className="flex items-center gap-2 font-heading text-2xl md:text-3xl font-semibold text-foreground tracking-tight"
        >
          <img src={logoImg} alt="Logo" className="w-8 h-8 rounded-sm object-contain" />
          Inspire 
        </Link>

        <nav className="hidden lg:flex items-center gap-8">
          {navLinks.map((link) => 
            link.href.startsWith("/#") ? (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-body tracking-wide text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.label}
                to={link.href}
                className="text-sm font-body tracking-wide text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="hidden lg:flex items-center gap-1.5 text-sm font-body text-primary hover:text-primary/80 transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  Admin
                </Link>
              )}
              <div className="hidden lg:flex items-center gap-3">
                <Link to="/profile" className="text-sm font-body text-muted-foreground flex items-center gap-1.5 hover:text-foreground transition-colors">
                  <User className="w-4 h-4" />
                  {user.email.split("@")[0]}
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-sm font-body text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <Link
              to="/signin"
              className="hidden lg:block text-sm font-body text-muted-foreground hover:text-foreground transition-colors"
            >
              Log In
            </Link>
          )}

          <Link to="/cart" className="relative" aria-label="Cart">
            <ShoppingBag className="w-5 h-5 text-foreground" />
            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-primary-foreground text-[10px] font-body flex items-center justify-center rounded-full">
              {totalItems}
            </span>
          </Link>
          <button
            className="lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label="Menu"
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-border bg-background px-6 py-6 space-y-4">
          {navLinks.map((link) => 
            link.href.startsWith("/#") ? (
              <a
                key={link.label}
                href={link.href}
                className="block text-sm font-body tracking-wide text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.label}
                to={link.href}
                className="block text-sm font-body tracking-wide text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            )
          )}
          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="block text-sm font-body text-primary hover:text-primary/80"
                  onClick={() => setOpen(false)}
                >
                  🛡 Admin Dashboard
                </Link>
              )}
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <Link to="/profile" onClick={() => setOpen(false)} className="text-sm font-body text-muted-foreground hover:text-foreground">
                   {user.email}
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-sm font-body text-destructive hover:text-destructive/80 flex items-center gap-1"
                >
                  <LogOut className="w-4 h-4" /> Logout
                </button>
              </div>
            </>
          ) : (
            <Link
              to="/signin"
              className="block text-sm font-body text-muted-foreground hover:text-foreground"
              onClick={() => setOpen(false)}
            >
              Log In
            </Link>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
