import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, Compass, LocateFixed, Send, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useSellerHelp } from "./HelpPreference";
import { createPortal } from "react-dom";
import { findStep, type TourName, type Walkthrough } from "./walkthroughs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { askGuide } from "@/services/api";
import SellerSupport from "../SellerSupport";
import { Instructions, Media, StepAction } from "./Guide";
import { localAnswer, tasks, useGuide, type Exchange } from "./topics";

const invitations = new Set<string>();

type ChatProps = {
  name: TourName;
  slug?: string; url?: string; tour: Walkthrough; available: number[];
  showStep: (index: number) => void; embedded?: boolean; active?: boolean;
};
function Conversation({ name, slug, url, close, tour, available, showStep }: ChatProps & { close: () => void }) {
  const q = useGuide(name !== "create");
  const guide = q.data;
  const [history, setHistory] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [ai, enableAI] = useState(false);
  const controller = useRef<AbortController>();
  const latest = useRef<HTMLDivElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { latest.current?.scrollIntoView({ block: "start" }); }, [history, waiting]);
  function point(index: number) {
    close();
    showStep(index);
  }
  const add = (entry: Exchange) => setHistory(prev => [...prev.slice(-9), entry]);
  async function ask(e: FormEvent) {
    e.preventDefault();
    const question = draft.trim();
    if (!question || waiting) return;
    setDraft("");
    const i = findStep(question, tour, available);
    const fallback: Exchange = i === undefined ? localAnswer(question, guide?.topics ?? []) :
      { question, message: tour.steps[i][2], step: i };
    if (!ai || !guide?.ai || /return|exchange|refund|restock|inspect|design|artwork|personaliz|personalis|photo|mockup|print/i.test(question)) return add(fallback);
    const abort = new AbortController();
    controller.current = abort;
    setWaiting(true);
    try {
      const reply = await askGuide(question, abort.signal);
      const topic = guide.topics.find(t => t.id === reply.id);
      if (reply.answer && topic) add({ question, topic, message: reply.answer, ai: true, step: i });
      else add(fallback);
    } catch (err) {
      if (!abort.signal.aborted) add({ ...fallback, message: [err instanceof Error ? err.message : "AI unavailable.", fallback.message].filter(Boolean).join(" ") });
    } finally { if (!abort.signal.aborted) setWaiting(false); }
  }
  return <>
    <div className="sg-thread">
      <div role="log" aria-label="Help answers" aria-live="polite">
        {history.map(({ question, topic, message, ai: generated, step, shortcut }, i) =>
          <div key={i} ref={i === history.length-1 && !waiting ? latest : undefined} className="sg-exchange">
            <div className="sg-bubble">{question}</div>
            {generated && <strong className="sg-ai"><Sparkles size={14}/>AI answer</strong>}
            {message && <p>{message}</p>}
            {shortcut && !["preview","create"].includes(name) &&
              <Link className="sg-go" to={shortcut.to} onClick={e => { if (!e.defaultPrevented) close(); }}>
                {shortcut.label}<Compass size={15} aria-hidden/>
              </Link>}
            {step !== undefined && available.includes(step) && <button className="sg-tour-link" type="button"
              onClick={() => point(step)}><LocateFixed size={16}/>Show me where</button>}
            {topic && <>
              <strong>{topic.title}</strong>
              {!generated && <Instructions topic={topic}/>}
              <Media topic={topic}/>
              {guide && name !== "preview" && <StepAction guide={guide} topic={topic} url={url} close={close}/>}
            </>}
          </div>)}
        {waiting && <div ref={latest} role="status">Checking the guides…</div>}
      </div>
      {!!available.length && <div className="sg-suggest">
        <button className="sg-tour-link" type="button" onClick={() => point(available[0])}><Compass size={17}/>Guide me on this page</button>
        <h3 className="mb-2 text-sm font-semibold">On this page</h3>
        <div className="sg-questions">{available.slice(0, 5).map(i =>
          <button key={i} type="button" disabled={waiting} onClick={() =>
            add({ question: tour.steps[i][1], message: tour.steps[i][2], step: i })}>{tour.steps[i][1]}</button>)}</div>
      </div>}
      {q.isError && !guide && <p role="status">Only local tips are available. <button type="button" onClick={() => q.refetch()}>Reload guides</button></p>}
      {!["preview","create"].includes(name) && <>
        <h3 className="mb-2 text-sm font-semibold">What would you like to do?</h3>
        <div className="sg-questions mb-4">{tasks.map(task =>
          <button key={task.to} type="button" disabled={waiting}
            onClick={() => add({question: task.label, message: task.message, shortcut: task})}>{task.label}</button>)}</div>
      </>}
      {!!guide?.topics.length && <h3 className="mb-2 text-sm font-semibold">Common questions</h3>}
      <div className="sg-questions">{guide&&guide.topics.length>1&&["How do I collect a T-shirt photo?","Can I charge for extra photos?","Where do I download the design?","How do I set up returns?","When can I restock?","How do I record a refund?"].map(question=><button key={question} onClick={()=>add(localAnswer(question,guide.topics))}>{question}</button>)}{guide?.topics.map(topic => <button key={topic.id} disabled={waiting}
        onClick={() => add({ question: topic.question, topic })}>{topic.question}</button>)}</div>
    </div>
    <div className="sg-compose">
      {guide?.ai && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ai}
        onChange={e => enableAI(e.target.checked)}/>Ask AI about my question</label>}
      <p>{ai && guide?.ai ? "Typed questions go to OpenAI. Leave out personal details, passwords and payment information." :
        "Built-in answers stay in this chat. Closing it clears the conversation."}</p>
      <form onSubmit={ask} className="flex gap-2">
        <input className="min-w-0 flex-1 rounded-xl border bg-white px-3 text-sm" value={draft} placeholder="Ask about your store…" aria-label="Seller question"
          maxLength={400} onChange={e => setDraft(e.target.value)}/>
        <Button type="submit" disabled={waiting || !draft.trim()} aria-label="Send question"><Send size={16}/></Button>
      </form>
      {slug && <SellerSupport slug={slug}/>}
    </div>
  </>;
}

export default function GuideChat(props: ChatProps) {
  const { enabled } = useSellerHelp();
  return enabled ? <ChatButton {...props}/> : null;
}

function ChatButton(props: ChatProps) {
  const [open, setOpen] = useState(false);
  const [invite, setInvite] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const latestPanel = useRef<HTMLDivElement>(null);
  const { tour, embedded, active, slug, name } = props;
  useEffect(() => {
    if (embedded || active) return;
    const seen = "seller:help-seen:" + (slug || "setup") + ":" +
      (["website", "payments", "editor"].includes(name) ? name : "first");
    if (invitations.has(seen) || invitations.has("dismissed")) return;
    invitations.add(seen);
    setInvite(true);
    const hide = () => setInvite(false);
    const timer = window.setTimeout(hide, 8500);
    window.addEventListener("scroll", hide, { once: true });
    window.addEventListener("input", hide, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", hide);
      window.removeEventListener("input", hide);
    };
  }, [embedded, active, slug, name]);
  function dismiss() {
    setInvite(false);
    invitations.add("dismissed");
  }
  const trigger = <div className={active ? "sg-docked" : embedded ? "sg-embedded" : "sg-float"}>
    {invite && !active && !open && <div className="sg-invite">
      <button type="button" onClick={() => button.current?.click()}>Need help? Ask me</button>
      <button type="button" aria-label="Dismiss invitation" onClick={dismiss}><X size={14}/></button>
    </div>}
    <DialogTrigger asChild>
      <button ref={button} type="button" className="sg-robot" aria-label="Help chat" title="Need help? Ask me">
        <Bot size={active || embedded ? 21 : 29} strokeWidth={2.1} aria-hidden/>
        {embedded && !active ? "Ask me" : <span className="sg-question-mark" aria-hidden>?</span>}
      </button>
    </DialogTrigger>
  </div>;
  return <Dialog open={open} onOpenChange={value => { setInvite(false); setOpen(value); }}>
    {embedded || active ? trigger : createPortal(trigger, document.body)}
    <DialogContent onOpenAutoFocus={event => { event.preventDefault(); latestPanel.current?.focus({preventScroll:true}); }} ref={latestPanel} tabIndex={-1} className="sd-dialog sg-chat w-[calc(100%-1.25rem)] gap-3 rounded-2xl bg-white p-4 text-slate-900 sm:rounded-2xl sm:p-5">
      <div className="sg-chat-head"><Bot size={30} aria-hidden/><div><DialogTitle className="mb-1">Seller help</DialogTitle>
        <DialogDescription>Ask me a question or pick a step. I can show you where to click.</DialogDescription></div></div>
      <Conversation {...props} key={tour.title} close={() => setOpen(false)}/>
    </DialogContent>
  </Dialog>;
}
