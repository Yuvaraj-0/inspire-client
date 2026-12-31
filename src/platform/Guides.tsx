import { useContext, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { platform, Session, usePlatform } from "./data";

type Video = { id: string; title: string; video: string };
const youtube = (id: string) => id ? "https://www.youtube.com/watch?v=" + id : "";

function GuideVideo({ item }: { item: Video }) {
  const { proof } = useContext(Session);
  const [current, setCurrent] = useState(youtube(item.video));
  const [url, setUrl] = useState(current);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(""); setError("");
    try {
      const result = await platform<{video: string}>("/guides", proof, { id: item.id, url });
      setCurrent(youtube(result.video));
      setUrl(youtube(result.video));
      setNotice(result.video ? "Video saved" : "Video removed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this video.");
    } finally { setBusy(false); }
  }
  return <form className="pc-editor" onSubmit={save}>
    <div className="pc-bar">
      <h2>{item.title}</h2>
      <a href={"/seller-guide/" + item.id + ".jpg"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-indigo-700">
        View screenshot <ExternalLink size={14}/>
      </a>
    </div>
    <label className="block min-w-0 text-sm">YouTube link for {item.title}
      <input type="url" className="mt-1 w-full" placeholder="https://youtu.be/…" value={url} maxLength={1000}
        disabled={busy} onChange={e => { setUrl(e.target.value); setError(""); setNotice(""); }} />
    </label>
    <div className="pc-actions">
      <button className="go" type="submit" disabled={busy || url.trim() === current}>
        {busy ? "Saving…" : !url.trim() && current ? "Remove video" : "Save link"}
      </button>
      {current && <a href={current} target="_blank" rel="noreferrer" className="text-sm underline">Watch saved video</a>}
      {notice && <span role="status">{notice}</span>}
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
    </div>
  </form>;
}

export default function Guides() {
  const { data, error, retry } = usePlatform<Video[]>("/guides");
  if (error) return <p role="alert">{error} <button onClick={retry}>Retry</button></p>;
  if (!data) return <p role="status">Loading guides…</p>;
  return <div className="pc space-y-4">
    <p>Each step includes a screenshot. Add an optional YouTube video for all eligible sellers. Clear a link and choose Remove video to keep just the screenshot.</p>
    {data.map(item => <GuideVideo key={item.id} item={item}/>)}
  </div>;
}
