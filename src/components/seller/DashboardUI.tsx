import { useId, type ReactNode } from "react";
import { Search, X, type LucideIcon } from "lucide-react";

export function PageTitle({ title, subtitle, children }: { title: string; subtitle: ReactNode; children?: ReactNode }) {
  return <div className="sd-title">
    <div><h2>{title}</h2><div className="sd-hint">{subtitle}</div></div>
    {children}
  </div>;
}

export function StatusBadge({ status }: { status: string }) {
  return <span className="sd-badge" data-status={status}>{status.replace(/_/g," ")}</span>;
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="sd-empty">
    <span className="sd-symbol"><Icon size={23}/></span>
    <h3>{title}</h3>{children}
  </div>;
}

export function SearchBox({ value, change, label }: { value: string; change: (s: string) => void; label: string }) {
  return <div className="sd-search"><Search size={17} aria-hidden/>
    <input value={value} onChange={e => change(e.target.value)} placeholder={label} aria-label={label} />
    {value && <button aria-label="Clear search" onClick={() => change("")}><X size={16}/></button>}
  </div>;
}

export function UsageBar({ count, limit }: { count: number; limit: number }) {
  return <div className="sd-meter" aria-hidden><span style={{width: Math.min(100, 100 * count / limit) + "%"}}/></div>;
}

// Layered store tiles scale from the sidebar mark to the plan illustrations.
export function PlanMark({ basic }: { basic: boolean }) {
  const id = useId();
  return <svg className="sd-mark" viewBox="0 0 68 68" fill="none" aria-hidden>
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor={basic ? "#CAB6FF" : "#C0E8FF"}/><stop offset=".55" stopColor={basic ? "#8761FF" : "#6BA6FA"}/>
      <stop offset="1" stopColor={basic ? "#5532DA" : "#4378DD"}/>
    </linearGradient></defs>
    {(basic ? [20,10,0] : [13,3]).map((offset,i) => <g key={offset} transform={"translate(0 "+offset+")"}>
      <path d="M5 23v5q0 3 4 5l21 11q4 2 8 0l21-11q4-2 4-5v-5Z" fill={basic ? "#5032B7" : "#3468C6"}/>
      <path d="M8 19 30 7q4-2 8 0l22 12q6 4 0 8L38 39q-4 2-8 0L8 27q-6-4 0-8Z" fill={"url(#"+id+")"} stroke="#FFFFFF" strokeOpacity=".8" strokeWidth="1.2"/>
      {i === (basic ? 2 : 1) && <path d="M34 12q1 9 17 11-16 2-17 11Q32 25 17 23q15-2 17-11" fill="white" opacity=".93"/>}
    </g>)}
  </svg>;
}
