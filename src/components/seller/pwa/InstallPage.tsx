import { useEffect, useState } from "react";
import { ArrowRight, BellRing, Check, Download, EllipsisVertical, Share, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { apple, useInstallation, useWorker } from "./installation";
import "./install.css";

export default function InstallPage() {
  const { installed, install, guide, setGuide } = useInstallation();
  const worker = useWorker();
  const [ios, setIos] = useState(apple);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = "Install TechVStore Seller";
    return () => { document.title = title; };
  }, []);
  const ready = installed;
  return <main className="tv-install">
    <section aria-labelledby="install-heading">
      <img alt="" src="/seller-192.png" width="80" height="80" />
      <h1 id="install-heading">TechVStore Seller</h1>
      <p className="tv-install-lead">Manage your store and get new order alerts right from your phone.</p>
      {ready ? <p role="status" className="tv-installed"><Check/> Installed on this device</p> : <>
        <div className="tv-device" role="group" aria-label="Your phone">
          {["Android", "iPhone"].map((name, i) => <button key={name} aria-pressed={ios === !!i}
            onClick={() => { setIos(!!i); setHelp(false); setGuide(false); }}>{name}</button>)}
        </div>
        {!ios && <button className="tv-install-primary" onClick={apple() ? () => setHelp(true) : install}>
          <Download size={19}/>{apple() ? "Show Android steps" : "Install app"}
        </button>}
        {ios || guide || help ? <div aria-live="polite" className="tv-instructions">
          <h2>{ios ? "Install with Safari" : "Install with Chrome"}</h2>
          <ol>
            <li>Open this link in {ios ? "Safari" : "Chrome"} and tap {ios ? <><Share/> <b>Share</b></> : <><EllipsisVertical/> <b>More</b></>}.</li>
            <li>Choose <b>Add to Home Screen</b>{ios ? ". Turn on Open as Web App if shown, then tap Add." : " or Install app, then confirm."}</li>
            <li>Open <b>TechVStore Seller</b> from your Home Screen and sign in.</li>
          </ol>
        </div> : <button className="tv-help" onClick={() => setHelp(true)}><Smartphone size={16}/> Show manual steps</button>}
        {worker.failed && <p role="alert">Couldn’t load the installer. <button onClick={worker.retry}>Retry</button></p>}
      </>}
      <aside><BellRing aria-hidden/><p><b>Get order alerts</b>Open Settings in the seller dashboard, choose <strong>Enable alerts</strong>, then allow notifications.{ios && " Requires iOS 16.4 or later and the Home Screen app."}</p></aside>
      <Link to="/dashboard" className={ready ? "tv-install-primary" : "tv-dashboard-link"}>Open seller dashboard <ArrowRight size={18}/></Link>
    </section>
  </main>;
}
