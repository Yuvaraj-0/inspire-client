import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import { Camera, Check, House, KeyRound, LogOut, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { date, useCustomer, type Address, type Profile } from "./data";
import { Face } from "./AccountMenu";
import { useSignOut } from "./navigation";

function useSave() {
  const { refresh, call } = useCustomer();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(path: string, method: string, data: unknown, message: string) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      await call(path, method, data);
      await refresh();
      toast.success(message);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, save, error, setError };
}
function Modal({
  title,
  children,
  close,
  busy,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function cancel() {
    if (!busy && (!dirty || confirm("Discard unsaved changes?"))) close();
  }
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="ca-panel ca-modal"
      onChange={() => setDirty(true)}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className="ca-row">
        <h2>{title}</h2>
        <button className="ca-btn" disabled={busy} aria-label="Close" onClick={cancel}>
          <X />
        </button>
      </div>
      {children}
      <button className="ca-link mt-3" disabled={busy} onClick={cancel}>
        Cancel
      </button>
    </dialog>
  );
}
function Submit({ busy, error, label = "Save changes" }: { busy: boolean; error: string; label?: string }) {
  return (
    <>
      {error && (
        <p className="co-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="ca-btn primary">
        {busy ? "Saving…" : label}
      </button>
    </>
  );
}
function validPhone(value: string) {
  return /^\+?[0-9 ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ""));
}
function Avatar({ person }: { person: Profile }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const form = useSave();
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const src = URL.createObjectURL(file);
    setPreview(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  async function update() {
    const data = new FormData();
    if (file) data.append("image", file);
    else if (!confirm("Remove your profile photo?")) return;
    if (await form.save("/avatar", file ? "POST" : "DELETE", file ? data : undefined, "Photo updated"))
      setFile(undefined);
  }
  return (
    <div className="ca-panel ca-photo">
      <Face person={person} image={preview || person.avatar} />
      <div>
        <h2>{person.name || "Profile photo"}</h2>
        <p>{person.email}</p>
        <input
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          aria-label="Choose photo"
          ref={input}
          onChange={(e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (!selected) return;
            if (
              !["image/png", "image/jpeg", "image/webp"].includes(selected.type) ||
              selected.size > 5 * 1024 * 1024
            ) {
              form.setError("Choose a PNG, JPEG or WebP up to 5 MB.");
              return;
            }
            form.setError("");
            setFile(selected);
          }}
        />
        <div className="ca-actions mt-3">
          <button className="ca-btn" disabled={form.busy} onClick={() => input.current?.click()}>
            <Camera />
            {person.avatar ? "Replace photo" : "Choose photo"}
          </button>
          {file && (
            <button className="ca-btn primary" disabled={form.busy} onClick={update}>
              {form.busy ? "Uploading…" : "Save photo"}
            </button>
          )}
          {(file || person.avatar) && (
            <button
              className="ca-btn"
              disabled={form.busy}
              onClick={() => {
                form.setError("");
                if (file) setFile(undefined);
                else void update();
              }}
            >
              {file ? "Discard photo" : "Remove photo"}
            </button>
          )}
        </div>
        {form.error && <p role="alert">{form.error}</p>}
      </div>
    </div>
  );
}

export function EditProfile({ person }: { person: Profile }) {
  const [edit, setEdit] = useState(false);
  const form = useSave();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const phone = String(data.get("phone")).trim(),
      name = String(data.get("name")).trim();
    if (!name) return form.setError("Enter your name.");
    if (phone && !validPhone(phone)) return form.setError("Enter a valid mobile number.");
    if (await form.save("/profile", "PUT", { name, phone }, "Profile saved")) setEdit(false);
  }
  return (
    <>
      <h1>My profile</h1>
      <Avatar person={person} />
      <div className="ca-panel">
        <div className="ca-row">
          <h2>Personal information</h2>
          <button
            className="ca-btn"
            onClick={() => {
              form.setError("");
              setEdit(true);
            }}
          >
            <Pencil />
            Edit profile
          </button>
        </div>
        <dl>
          {[
            ["Full name", person.name],
            ["Email", person.email],
            ["Mobile number", person.phone],
            ["Customer since", date(person.since)],
          ].map(([label, value]) => (
            <div key={label} className="ca-row ca-event">
              <dt>{label}</dt>
              <dd>{value || "Not added"}</dd>
            </div>
          ))}
        </dl>
      </div>
      {edit && (
        <Modal title="Edit profile" close={() => setEdit(false)} busy={form.busy}>
          <form onSubmit={submit} className="ca-form">
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={120} defaultValue={person.name} />
            </label>
            <label>
              Mobile number
              <input type="tel" autoComplete="tel" maxLength={32} name="phone" defaultValue={person.phone} />
            </label>
            <label>
              Email
              <input type="email" value={person.email} readOnly />
            </label>
            <p>Your sign-in email is fixed until email change verification is available.</p>
            <Submit {...form} />
          </form>
        </Modal>
      )}
    </>
  );
}

const addressFields = [
  ["name", "Full name", "name", 120],
  ["phone", "Mobile number", "tel", 32],
  ["phone2", "Alternative phone", "off", 32],
  ["address", "Delivery address", "street-address", 1000],
  ["city", "City", "address-level2", 100],
  ["state", "State", "address-level1", 100],
  ["pincode", "PIN code", "postal-code", 6],
  ["landmark", "Landmark", "off", 200],
  ["deliveryInstructions", "Delivery instructions", "off", 500],
] as const;
export function AddressBook({ person }: { person: Profile }) {
  const [edit, setEdit] = useState<Partial<Address> | null>(null);
  const form = useSave();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const fields = Object.fromEntries(data);
    if (!validPhone(String(fields.phone)) || (fields.phone2 && !validPhone(String(fields.phone2))))
      return form.setError("Check the phone numbers.");
    if (
      await form.save(
        "/addresses" + (edit?.id ? "/" + edit.id : ""),
        edit?.id ? "PUT" : "POST",
        { ...fields, isDefault: data.has("isDefault") },
        "Address saved",
      )
    )
      setEdit(null);
  }
  function open(row: Partial<Address>) {
    form.setError("");
    setEdit(row);
  }
  return (
    <>
      <div className="ca-row">
        <h1>Saved addresses</h1>
        <button className="ca-btn primary" onClick={() => open({ name: person.name, phone: person.phone })}>
          <Plus />
          Add address
        </button>
      </div>
      {!person.addresses.length && (
        <section className="ca-panel ca-empty">
          <MapPin size={36} />
          <h2>Where should we deliver?</h2>
          <p>Save an address for faster checkout.</p>
        </section>
      )}
      <div className="ca-grid">
        {person.addresses.map(({ id, ...row }) => (
          <section className="ca-panel" key={id}>
            <div className="ca-row">
              <h2 className="ca-link">
                <House />
                {row.label}
              </h2>
              {row.isDefault && (
                <span className="ca-status delivered">
                  <Check size={16} />
                  Default
                </span>
              )}
            </div>
            <b>{row.name}</b>
            <p>{[row.address, row.landmark, row.city, row.state, row.pincode].filter(Boolean).join(", ")}</p>
            <p>{row.phone}</p>
            <div className="ca-actions mt-4">
              <button className="ca-btn" disabled={form.busy} onClick={() => open({ id, ...row })}>
                <Pencil />
                Edit
              </button>
              <button
                className="ca-btn"
                disabled={form.busy}
                onClick={() => {
                  if (confirm("Delete this address?"))
                    void form.save("/addresses/" + id, "DELETE", undefined, "Address removed");
                }}
              >
                <Trash2 />
                Delete
              </button>
              {!row.isDefault && (
                <button
                  className="ca-link"
                  disabled={form.busy}
                  onClick={() =>
                    form.save(
                      "/addresses/" + id,
                      "PUT",
                      { ...row, isDefault: true },
                      "Default address changed",
                    )
                  }
                >
                  Set default
                </button>
              )}
            </div>
          </section>
        ))}
      </div>
      {!edit && form.error && <p role="alert">{form.error}</p>}
      {edit && (
        <Modal title={edit.id ? "Edit address" : "Add address"} close={() => setEdit(null)} busy={form.busy}>
          <form onSubmit={submit} className="ca-form">
            <label>
              Address type
              <select name="label" defaultValue={edit.label}>
                {["Home", "Work", "Other"].map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            </label>
            <div className="ca-grid">
              {addressFields.map(([key, label, complete, max]) => {
                const optional = ["landmark", "deliveryInstructions", "phone2"].includes(key);
                return (
                  <label key={key}>
                    {label}
                    {optional ? " (optional)" : ""}
                    <input
                      name={key}
                      defaultValue={edit[key]}
                      autoComplete={complete}
                      required={!optional}
                      maxLength={max}
                      type={key.startsWith("phone") ? "tel" : "text"}
                      inputMode={key === "pincode" ? "numeric" : undefined}
                      pattern={key === "pincode" ? "[1-9][0-9]{5}" : undefined}
                    />
                  </label>
                );
              })}
            </div>
            <label>
              <input
                name="isDefault"
                type="checkbox"
                defaultChecked={edit.isDefault || !person.addresses.length}
              />{" "}
              Use as default address
            </label>
            <Submit {...form} label="Save address" />
          </form>
        </Modal>
      )}
    </>
  );
}

export function Settings({ person }: { person: Profile }) {
  const form = useSave();
  const signOut = useSignOut();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const node = e.currentTarget;
    const { current, password, confirm } = Object.fromEntries(new FormData(node));
    if (password !== confirm) return form.setError("Passwords do not match.");
    if (new TextEncoder().encode(String(password)).length > 72)
      return form.setError("Use a password up to 72 bytes.");
    if (await form.save("/password", "PUT", { current, password }, "Password changed")) {
      node.reset();
      signOut();
    }
  }
  return (
    <>
      <h1>Account settings</h1>
      <div className="ca-panel">
        <h2>Sign-in methods</h2>
        <b>{person.email}</b>
        <p>
          {[person.hasPassword && "Email and password", person.google && "Google"]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <button className="ca-btn mt-4" onClick={signOut}>
          <LogOut />
          Sign out
        </button>
      </div>
      {person.hasPassword ? (
        <form className="ca-panel ca-form" onSubmit={submit}>
          <h2 className="ca-link">
            <KeyRound />
            Change password
          </h2>
          <p>This changes your sign-in password across all stores.</p>
          <label>
            Current password
            <input type="password" autoComplete="current-password" name="current" required />
          </label>
          <label>
            New password
            <input type="password" autoComplete="new-password" name="password" minLength={8} required />
          </label>
          <label>
            Confirm password
            <input type="password" autoComplete="new-password" name="confirm" required />
          </label>
          <Submit {...form} label="Change password" />
        </form>
      ) : (
        <p>Use your Google account to manage your password.</p>
      )}
    </>
  );
}
