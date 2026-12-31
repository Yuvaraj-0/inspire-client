import { useEffect, useState, useRef } from "react";
import { request } from "@/services/api";
import { type Answers, type Config, type Photo, photos } from "./model";

export function usePhotos(path: string, config: Config, answers: Answers) {
  const loaded = useRef<Record<string, Photo>>({});
  const [images, set] = useState<Record<string, Photo>>({});
  const [error, fail] = useState(""),
    [run, retry] = useState(0);
  const key = config.fields.flatMap((f) => photos(answers, f).map((v) => v.asset)).join(",");
  useEffect(() => {
    if (!path || !key) return;
    const controller = new AbortController();
    async function load() {
      fail("");
      for (const id of key.split(",")) {
        if (controller.signal.aborted) return;
        if (loaded.current[id]) continue;
        try {
          const img = await request<Photo>(path + "/assets/" + id, { signal: controller.signal });
          if (!controller.signal.aborted) {
            loaded.current[id] = img;
            set({ ...loaded.current });
          }
        } catch {
          if (!controller.signal.aborted) fail("Could not load a private photo.");
          return;
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [path, key, run]);
  return {
    images,
    error: error && (
      <p role="alert">
        {error}{" "}
        <button type="button" onClick={() => retry((v) => v + 1)}>
          Retry
        </button>
      </p>
    ),
  };
}
