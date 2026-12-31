import {
  Children,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Bot, CircleHelp, Eye, X } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { copyPages } from "@/lib/storefrontCopy";
import { field, type FieldKey, type FieldInfo } from "./registry";
import "./fields.css";

import { useSellerHelp } from "../guide/HelpPreference";
import { FieldContext, type FieldActions } from "./useInspector";

type Guide = FieldInfo | FieldKey;
function Tools({ info, actions }: { info: FieldInfo; actions: FieldActions }) {
  const { enabled } = useSellerHelp();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);
  // This card may be above both the category and product dialogs. Escape belongs
  // to the top card only, regardless of which dialog owns the keyboard focus.
  useLayoutEffect(() => {
    if (!open) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
    window.addEventListener("keydown", dismiss, true);
    return () => window.removeEventListener("keydown", dismiss, true);
  }, [open]);
  function act(chat = false) {
    const node = trigger.current!;
    const host = node.closest<HTMLElement>("[data-field]")!;
    leaving.current = true;
    setOpen(false);
    if (chat) {
      const robot =
        node.closest(".swalk-catalog")?.querySelector<HTMLButtonElement>(".sg-robot") ||
        document.querySelector<HTMLButtonElement>(".swalk-catalog .sg-robot") ||
        document.querySelector<HTMLButtonElement>(".sd-site .sg-robot, .sg-float .sg-robot");
      robot?.click();
    } else actions.inspect(info, host, true);
  }
  return (
    <span className="fe-actions">
      <Popover
        open={open}
        onOpenChange={(v) => {
          leaving.current = false;
          setOpen(v);
        }}
      >
        <PopoverTrigger asChild>
          <button ref={trigger} type="button" title={"Help for " + info.title}>
            <CircleHelp aria-hidden size={16} />
            <span className="sr-only">Help for {info.title}</span>
          </button>
        </PopoverTrigger>
        {open && (
          <PopoverContent
            className="fe-card"
            sideOffset={6}
            collisionPadding={10}
            aria-label={info.title + " help"}
            onCloseAutoFocus={(e) => {
              if (leaving.current) e.preventDefault();
            }}
          >
            <div>
              <strong>{info.title}</strong>
              <button type="button" aria-label="Close field help" onClick={() => setOpen(false)}>
                <X size={17} />
              </button>
            </div>
            {info.page && (
              <small>
                {copyPages[info.page]} · {info.selector ? "Draft preview" : "When shopping"}
              </small>
            )}
            <p>{info.help}</p>
            <p className="fe-example">
              <b>Example</b> {info.example}
            </p>
            <div className="fe-choices">
              {info.selector && (
                <button type="button" onClick={() => act()}>
                  <Eye size={16} /> Show in preview
                </button>
              )}
              {enabled && <button type="button" onClick={() => act(true)}>
                <Bot size={16} /> Ask me
              </button>}
            </div>
          </PopoverContent>
        )}
      </Popover>
      {info.selector && (
        <button
          type="button"
          className="fe-eye"
          title={"Preview " + info.title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => act()}
        >
          <Eye aria-hidden size={16} />
          <span className="sr-only">Preview {info.title}</span>
        </button>
      )}
    </span>
  );
}

// Controls are siblings of the label. A help tap must never toggle the field or launch its picker.
export function Guided({
  guide,
  children,
  inline = false,
  row,
}: {
  guide: Guide;
  children?: ReactNode;
  inline?: boolean;
  row?: string;
}) {
  const actions = useContext(FieldContext);
  const unbind = useRef<() => void>();
  if (!actions) return <>{children}</>;
  const setting = typeof guide === "string" ? field(guide) : guide;
  const info = row ? { ...setting, id: setting.id + "." + row } : setting;
  const Tag = inline ? "span" : "div";
  return (
    <Tag
      data-field={info.id}
      data-inspected={actions.current === info.id || undefined}
      className={inline ? "fe-inline" : "fe-field"}
      ref={(el: HTMLElement | null) => {
        unbind.current?.();
        unbind.current = el ? actions.register(el, info) : undefined;
      }}
      onFocus={(e) => {
        if (e.target.matches("input,textarea,select")) actions.inspect(info, e.currentTarget, false);
      }}
    >
      {children}
      <Tools actions={actions} info={info} />
    </Tag>
  );
}
export function Field({
  guide,
  children,
  row,
  ...props
}: ComponentProps<"label"> & { guide: Guide; row?: string }) {
  const enabled = useContext(FieldContext);
  if (!enabled) return <label {...props}>{children}</label>;
  const parts = Children.toArray(children);
  const check = props.className?.includes("!flex");
  return (
    <Guided guide={guide} row={row}>
      <label {...props}>
        {check ? (
          children
        ) : (
          <>
            <span className="fe-name">{parts.slice(0, -1)}</span>
            {parts.slice(-1)}
          </>
        )}
      </label>
    </Guided>
  );
}
