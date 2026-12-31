import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import GuideChat from "@/components/seller/guide/Chat";
import { tours } from "@/components/seller/guide/walkthroughs";
import type { CopyPage } from "@/lib/storefrontCopy";
import { PagePicker, type PreviewProps } from "./PagePreview";
import { Controls, Screen } from "./TemplateGallery";
import "./draft-preview.css";

type Props = PreviewProps & {
  page: CopyPage;
  selectPage: (page: CopyPage) => void;
  selectSection: (key: string, item?: string) => void;
  beforeOpen?: () => void;
};

// Keep the editor mounted. Browsing other pages should never move the editor
// or change the selected field unless the seller explicitly taps a section.
export default function DraftPreview({page, selectPage, selectSection, beforeOpen, ...props}: Props) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(page);
  const [width, setWidth] = useState(390);
  const [item, setItem] = useState("");
  const [tip, setTip] = useState<number>();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scroll = useRef(0);
  const jump = useRef<() => void>();
  const product = props.products.find(p => p.id === item) || props.products[0];
  const steps = tours.preview.steps;

  function change(next: boolean) {
    if (next) {
      scroll.current = window.scrollY;
      beforeOpen?.();
      setTip(undefined);
      setView(page);
      setWidth(390);
    }
    setOpen(next);
  }
  function edit(key: string, id?: string) {
    jump.current = () => {
      selectPage(view);
      selectSection(key, id);
    };
    setOpen(false);
  }
  return <Dialog.Root open={open} onOpenChange={change}>
    <Dialog.Trigger asChild>
      <Button ref={trigger} type="button" variant="outline" className="rounded-lg lg:hidden">
        <Eye/>Preview
      </Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-white"/>
      <Dialog.Content className="draft-preview" ref={panel}
        onCloseAutoFocus={event => {
          event.preventDefault();
          const action = jump.current;
          jump.current = undefined;
          if (action) action();
          else {
            trigger.current?.focus({preventScroll:true});
            window.scrollTo({top:scroll.current, behavior:"instant"});
          }
        }}>
        <div className="draft-head">
          <Dialog.Close className="draft-back"><ArrowLeft size={18}/>Back to editing</Dialog.Close>
          <Dialog.Title>Draft preview</Dialog.Title>
          <GuideChat embedded name="preview" slug={props.store.slug} tour={tours.preview}
            available={steps.map((_,i) => i)} showStep={index => {
              setTip(index);
              requestAnimationFrame(() => {
                const el = panel.current?.querySelector<HTMLElement>(steps[index][0]);
                (el?.querySelector<HTMLElement>("button[aria-pressed=true]") || el)?.focus({preventScroll:true});
              });
            }}/>
        </div>
        <div className="draft-controls">
          <PagePicker page={view} select={setView}/>
          <Controls width={width} set={setWidth}/>
        </div>
        {["product","cart","checkout"].includes(view) && (product ?
          <label className="draft-item">Item
            <select className="tg-picker" value={product.id} onChange={e => setItem(e.target.value)}>
              {props.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label> : <button type="button" className="draft-back" onClick={() => edit("featuredProducts")}>Add a product</button>)}
        <Dialog.Description aria-live="polite" className="draft-hint">
          {tip === undefined ? "Tap a section to edit it. Your draft stays private." : steps[tip][2]}
          {tip !== undefined && <button type="button" onClick={() => setTip(undefined)}>Got it</button>}
        </Dialog.Description>
        <Screen {...props} width={width} page={view} product={product} selectSection={edit}/>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
