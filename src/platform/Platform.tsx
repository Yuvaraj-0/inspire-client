import { sessionToken } from "@/lib/sessionToken";
import { useState, useEffect, FormEvent } from "react";
import { Navigate, Link, NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserRoundCheck,
  Store,
  Package,
  ShoppingBag,
  ReceiptText,
  Wallet,
  ChartNoAxesCombined,
  Headphones,
  Star,
  Megaphone,
  BookOpen,
  Activity,
  ShieldCheck,
  ScrollText,
  LogOut,
  Layers3,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { authPage, platformDestination } from "@/lib/authDestination";
import { Access, Session, root, platform, title, usePlatform } from "./data";
import Records from "./Records";
import Guides from "./Guides";
import Plans from "./Plans";
import Reports from "./Reports";
import "./platform.css";
const icons = {
  overview: LayoutDashboard,
  users: Users,
  customers: UserRoundCheck,
  stores: Store,
  products: Package,
  orders: ShoppingBag,
  subscriptions: ReceiptText,
  plans: Layers3,
  payments: Wallet,
  revenue: ChartNoAxesCombined,
  tickets: Headphones,
  reviews: Star,
  announcements: Megaphone,
  guides: BookOpen,
  operations: Activity,
  staff: ShieldCheck,
  audit: ScrollText,
};
const names: Record<string, string> = {
  stores: "Sellers & stores",
  plans: "Billing plans",
  guides: "Seller guides",
  tickets: "Support inbox",
  staff: "Staff access",
  audit: "Audit log",
  revenue: "Revenue analytics",
  operations: "Operations",
  users: "User accounts",
};
function useAdminLoginUrl() {
  const { pathname } = useLocation();
  return authPage("/signin", platformDestination(pathname) ? pathname : root);
}

function AdminLogin({ reason }: { reason?: "wrong-account" | "expired" }) {
  const loginUrl = useAdminLoginUrl();
  return <Navigate replace to={loginUrl} state={{ adminReason: reason }} />;
}

function Unlock({ onGrant }: { onGrant: (a: Access) => void }) {
  const { data, error, status, retry } = usePlatform<{ enrolled?: boolean; recent?: boolean; access?: Access }>("/access");
  const { logout } = useAuth();
  const loginUrl = useAdminLoginUrl();
  const [setup, setSetup] = useState<{ secret: string; enrollment: string }>();
  const [code, setCode] = useState("");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data?.access) onGrant(data.access);
  }, [data, onGrant]);
  // Only the API can decide whether this account has platform access.
  if (status === 403 && error === "Platform permission required") return <AdminLogin reason="wrong-account" />;
  if (status === 401 || (!data?.access && data?.recent === false)) return <AdminLogin reason="expired" />;
  if ((!data && error === undefined) || data?.access) return <p role="status">Opening dashboard…</p>;
  async function verify(event: FormEvent) {
    event.preventDefault();
    if (busy || !data?.recent) return;
    setBusy(true);
    setIssue("");
    try {
      if (!data.enrolled && !setup) setSetup(await platform("/enroll", "", {}));
      else onGrant(await platform("/verify", "", { code, enrollment: setup?.enrollment }));
    } catch (e) {
      setIssue((e as Error).message);
      setCode("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="pa gate">
      <form onSubmit={verify}>
        <LockKeyhole size={28} />
        <h1>Platform access</h1>
        {error || !data?.recent ? (
          <>
            <p role="alert">{status === 429 ? "Too many access checks. Wait a minute and try again." :
              "We couldn’t check admin access. Check your connection and try again. Your sign-in is still saved."}</p>
            <button className="go" type="button" onClick={retry}>
              Retry
            </button>
          </>
        ) : (
          <>
            {setup && (
              <>
                <p>
                  In your authenticator app, add a time-based account named TechVStore. Enter this private setup key.
                </p>
                <code>{setup.secret}</code>
              </>
            )}
            {setup || data.enrolled ? (
              <label>
                Authenticator or recovery code
                <input
                  required
                  autoComplete="one-time-code"
                  maxLength={24}
                  autoCapitalize="none"
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            ) : (
              <p>This account requires two-step verification. Use an authenticator app to complete setup.</p>
            )}
            {issue && <p role="alert">{issue}</p>}
            <button className="go" disabled={busy}>
              {busy ? "Checking…" : setup || data.enrolled ? "Verify and continue" : "Set up authenticator"}
            </button>
          </>
        )}
        <Link to={loginUrl} replace>Sign in with another admin account</Link>
        <Link to="/dashboard">Seller dashboard</Link>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </form>
    </main>
  );
}
function Console() {
  const { user, logout } = useAuth();
  const [grant, setGrant] = useState<Access>();
  const [mini, setMini] = useState(false);
  const section = useLocation().pathname.split("/")[2] || "overview";
  useEffect(() => {
    if (!grant) return;
    const lock = () => setGrant(undefined);
    const check = () => {
      if (sessionToken()) platform("/session", grant.proof).catch(lock);
      else lock();
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("platform-locked", lock);
    window.addEventListener("focus", check);
    window.addEventListener("pagehide", lock);
    return () => {
      clearInterval(timer);
      window.removeEventListener("platform-locked", lock);
      window.removeEventListener("focus", check);
      window.removeEventListener("pagehide", lock);
    };
  }, [grant]);
  if (!grant) return <Unlock onGrant={setGrant} />;
  if (grant.codes)
    return (
      <main className="pa gate">
        <section>
          <ShieldCheck />
          <h1>Save recovery codes</h1>
          <p>Store these one-use codes securely. They appear only once.</p>
          <code>{grant.codes.join("\n")}</code>
          <button className="go" onClick={() => setGrant({ ...grant, codes: undefined })}>
            I saved the codes
          </button>
        </section>
      </main>
    );
  if (!grant.sections.includes(section)) return <Navigate replace to={root + "/" + grant.sections[0]} />;
  return (
    <Session.Provider value={grant}>
      <div className={"pa shell " + (mini ? "mini" : "")}>
        <aside>
          <div className="brand">
            <img src="/techvstore.svg" width="29" height="29" alt="" />
            <strong>TechVStore</strong>
            <small>Platform</small>
          </div>
          <nav aria-label="Platform navigation">
            {grant.sections.map((key) => {
              const Icon = icons[key as keyof typeof icons];
              return (
                <NavLink
                  key={key}
                  title={names[key] || title(key)}
                  to={key === "overview" ? root : root + "/" + key}
                  end
                  className={key === section ? "active" : ""}
                >
                  <Icon size={18} />
                  <span>{names[key] || title(key)}</span>
                </NavLink>
              );
            })}
          </nav>
          <button onClick={logout}>
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </aside>
        <div className="work">
          <header>
            <button aria-label="Toggle navigation" onClick={() => setMini(!mini)}>
              {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <span>Platform administration</span>
            <div className="identity">
              <b>{user.email.slice(0, 1).toUpperCase()}</b>
              <div>
                {user.email}
                <small>{title(grant.role)}</small>
              </div>
            </div>
            <button onClick={() => grant.passwordOnly ? logout() : setGrant(undefined)}>
              <LockKeyhole size={15} />
              Lock
            </button>
          </header>
          <main>
            <h1>{names[section] || title(section)}</h1>
            {section === "guides" ? <Guides/> : section === "plans" ? <Plans/> : ["overview", "revenue"].includes(section) ? (
              <Reports key={section} overview={section === "overview"} />
            ) : (
              <Records key={section} section={section} />
            )}
          </main>
        </div>
      </div>
    </Session.Provider>
  );
}
export default function Platform() {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Restoring session…</p>;
  return user ? <Console key={user.id} /> : <AdminLogin />;
}
