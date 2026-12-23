import { useCallback, useEffect, useRef, useState } from "react";
import { LocateFixed, LoaderCircle } from "lucide-react";

type Area = { city: string; state: string; pincode: string };
type Suggestion = Area & { locality: string };
const asText = (value: unknown) =>
  typeof value === "string" && value.length <= 100 && !/[<>\p{Cc}]/u.test(value) ? value.trim() : "";

// Area suggestions never opt the customer into sharing a delivery pin.
async function findArea(coords: GeolocationCoordinates, signal: AbortSignal): Promise<Suggestion | null> {
  const { latitude, longitude, accuracy } = coords;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    accuracy > 5000
  )
    return null;
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: "en",
  });
  const response = await fetch("https://api.bigdatacloud.net/data/reverse-geocode-client?" + params, {
    signal,
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (!response.ok) throw new Error();
  const data = await response.json();
  if (data?.countryCode !== "IN") return null;
  const locality = asText(data.locality);
  const city = asText(data.city) || locality;
  const state = asText(data.principalSubdivision);
  const pin = asText(data.postcode).replace(/\s/g, "");
  return city || state
    ? {
        city,
        state,
        locality: city === locality ? "" : locality,
        pincode: /^[1-9]\d{5}$/.test(pin) ? pin : "",
      }
    : null;
}

export default function DeliveryLocation({
  hasAddress,
  apply,
}: {
  hasAddress: boolean;
  apply: (area: Area) => void;
}) {
  const request = useRef<AbortController>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [area, setArea] = useState<Suggestion>();
  const [applied, setApplied] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  function locate() {
    setArea(undefined);
    setApplied(false);
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage("Location is unavailable in this browser. Enter your address below.");
      return;
    }
    setPending(true);
    setMessage("Finding your delivery area…");
    const controller = new AbortController();
    request.current = controller;
    const finish = (text: string) => {
      if (controller.signal.aborted) return;
      controller.abort();
      setPending(false);
      setMessage(text);
    };
    const fallback = "Couldn’t find your location. Try again or enter your address below.";
    const timeout = window.setTimeout(() => finish(fallback), 20000);
    controller.signal.addEventListener("abort", () => clearTimeout(timeout), { once: true });
    try {
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          if (controller.signal.aborted) return;
          try {
            const result = await findArea(coords, controller.signal);
            if (controller.signal.aborted) return;
            if (!result) return finish("We couldn’t identify a delivery area in India. Enter it below.");
            setArea(result);
            finish("");
          } catch {
            finish(fallback);
          }
        },
        (error) =>
          finish(
            error.code === 1
              ? "Location permission was denied. Enter your address below or enable location in your browser."
              : fallback,
          ),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
      );
    } catch {
      finish(fallback);
    }
  }

  const fillArea = useCallback(
    ({ city, state, pincode }: Area) => {
      apply({ city, state, pincode });
      setApplied(true);
      setMessage("Check the delivery area and PIN code. Add your house number and street below.");
    },
    [apply],
  );

  // A saved address can arrive while the browser is asking for permission.
  useEffect(() => {
    if (area && !hasAddress && !applied) fillArea(area);
  }, [area, hasAddress, applied, fillArea]);

  return (
    <div className="co-detect">
      <button type="button" onClick={locate} disabled={pending} aria-describedby="delivery-privacy">
        {pending ? <LoaderCircle size={17} className="animate-spin" /> : <LocateFixed size={17} />}
        Use my current location
      </button>
      <small id="delivery-privacy">
        Optional. BigDataCloud receives your location and IP address to find your area and improve its
        location data.
      </small>
      <div role="status">
        {area && (
          <strong>{[area.locality, area.city, area.state, area.pincode].filter(Boolean).join(", ")}</strong>
        )}
        {message && <small>{message}</small>}
      </div>
      {area && !applied && hasAddress && (
        <>
          <small>
            Using this area clears the previous street, landmark and delivery instructions for this order.
          </small>
          <div className="co-choices">
            <button type="button" onClick={() => fillArea(area)}>
              Use this area
            </button>
            <button type="button" onClick={() => setArea(undefined)}>
              Keep my address
            </button>
          </div>
        </>
      )}
    </div>
  );
}
