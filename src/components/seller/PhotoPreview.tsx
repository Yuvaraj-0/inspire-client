import { useEffect, useState } from "react";

export default function PhotoPreview({file, className}: {file:File; className?:string}) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    setFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (failed) return <span className="text-destructive text-xs">Unreadable photo. Choose a different file.</span>;
  return src ? <img src={src} className={className} alt={"Preview of "+file.name}
    decoding="async" onError={() => setFailed(true)}/> : null;
}
