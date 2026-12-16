import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, Crown, Package, Sparkles } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { planGroups, type PlanContext } from "./planFeatures";

type Group = ReturnType<typeof planGroups>[number];
type RowProps = { expanded: string; toggle: (value: string) => void };

function PlanFeatureRow({ item, expanded, toggle }: RowProps & { item: Group["features"][number] }) {
  const { indicator, text, brief } = item;
  const Icon = item.icon;
  return (
    <Collapsible
      className="bp-feature"
      open={expanded === item.id}
      onOpenChange={(open) => toggle(open ? item.id : "")}
    >
      <CollapsibleTrigger className="bp-trigger">
        <Icon aria-hidden size={16} />
        <span>{item.label}</span>
        <span className="bp-value" data-indicator={indicator}>
          {indicator === "included" ? (
            <>
              <Check size={17} aria-hidden />
              <span className="sr-only">{text}</span>
            </>
          ) : indicator === "setup" ? (
            <>
              <span className="bp-setup-tag" aria-hidden title={text}>
                Setup
              </span>
              <span className="sr-only">{text}</span>
            </>
          ) : (
            text
          )}
        </span>
        <ChevronDown aria-hidden size={15} />
      </CollapsibleTrigger>
      <CollapsibleContent className="bp-reveal">
        <div className="bp-brief">{brief}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PlanFeatureSection({
  group,
  open,
  onOpen,
  ...rows
}: RowProps & { group: Group; open: boolean; onOpen: (value: boolean) => void }) {
  const Icon = group.icon;
  return (
    <Collapsible className="bp-group" open={open} onOpenChange={onOpen}>
      <h4>
        <CollapsibleTrigger className="bp-trigger">
          <Icon size={18} aria-hidden />
          <span>
            {group.name}{" "}
            <span className="bp-count">
              {group.features.length}
              <span className="sr-only"> features</span>
            </span>
          </span>
          <span className="bp-summary">{group.summary}</span>
          <ChevronDown size={17} aria-hidden />
        </CollapsibleTrigger>
      </h4>
      <CollapsibleContent className="bp-reveal">
        <div className="bp-rows">
          {group.features.map((item) => (
            <PlanFeatureRow key={item.id} item={item} {...rows} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function BillingPlanCard({
  active,
  children,
  ...context
}: PlanContext & { active: boolean; children: ReactNode }) {
  const [sections, setSections] = useState<string[]>([]);
  const [expanded, setExpanded] = useState("");
  const groups = planGroups(context);
  const featureCount = groups.reduce((sum, group) => sum + group.features.length, 0);
  const all = groups.every((group) => sections.includes(group.id));
  const { name, price } = context.option;
  const id = context.option.tier || context.option.id;
  const Icon = id === "free" ? Package : id === "basic" ? Sparkles : Crown;
  const ToggleIcon = all ? ChevronsDownUp : ChevronsUpDown;
  return (
    <article className="bp-card sd-panel" aria-label={name} data-tier={id} data-active={active}>
      <header className="bp-head">
        <span className="bp-icon">
          <Icon aria-hidden size={25} />
        </span>
        <h3>{name}</h3>
        <div className="bp-badges">
          {!active && id !== "free" && (
            <span className="bp-tier">{id === "basic" ? "Recommended" : "Advanced"}</span>
          )}
          {active && (
            <span className="bp-current">
              <Check size={13} aria-hidden />
              Current plan
            </span>
          )}
        </div>
        <div className="bp-price">
          <div>
            <strong>₹{price.toLocaleString("en-IN")}</strong>
            <span>/month</span>
          </div>
          {context.development && id !== "free" && <span>₹0 during development</span>}
        </div>
      </header>
      <div className="bp-inset">
        <div className="bp-toolbar">
          <span>{featureCount} features</span>
          <button
            type="button"
            onClick={() => {
              setSections(all ? [] : groups.map((group) => group.id));
              if (all) setExpanded("");
            }}
          >
            <ToggleIcon aria-hidden size={16} />
            {all ? "Collapse all" : "Expand all"}
            <span className="sr-only"> features</span>
          </button>
        </div>
        {groups.map((group) => (
          <PlanFeatureSection
            key={group.id}
            group={group}
            expanded={expanded}
            toggle={setExpanded}
            open={sections.includes(group.id)}
            onOpen={(open) => {
              setSections((list) => (open ? [...list, group.id] : list.filter((key) => key !== group.id)));
              if (!open && group.features.some((item) => item.id === expanded)) setExpanded("");
            }}
          />
        ))}
      </div>
      <div className="bp-actions">{children}</div>
    </article>
  );
}
