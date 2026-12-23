import { useLayoutEffect, useRef, useState } from "react";
import type { Delivery, DeliveryPin } from "@/services/api";

// A pin belongs to one checkout and destination. Never include it in a saved address or sign-in handoff.
export function useDeliveryPin(checkout: string, destination: Delivery) {
  const { address, landmark, city, state, pincode } = destination;
  const [pin, setPin] = useState<DeliveryPin>();
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController>();

  // Clear the previous reading before the browser paints or accepts another submission.
  useLayoutEffect(() => {
    setPin(undefined);
    setLocating(false);
    setMessage("");
    return () => pending.current?.abort();
  }, [checkout, address, landmark, city, state, pincode]);

  function share(enabled: boolean) {
    pending.current?.abort();
    setPin(undefined);
    setLocating(false);
    setMessage("");
    if (!enabled) return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage("Location is unavailable here. You can order using your written address.");
      return;
    }
    // A browser position request can't be cancelled. Ignore any late callback after an edit or opt-out.
    const request = new AbortController();
    pending.current = request;
    setLocating(true);
    function finish(error: string, reading?: DeliveryPin) {
      if (request.signal.aborted) return;
      request.abort();
      setLocating(false);
      setMessage(error);
      setPin(reading);
    }
    const retry = "Couldn’t get a precise pin. Try again or order with your written address.";
    const timeout = window.setTimeout(() => finish(retry), 20000);
    request.signal.addEventListener("abort", () => window.clearTimeout(timeout), { once: true });
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        const { latitude, longitude, accuracy } = coords;
        if (![latitude, longitude, accuracy].every(Number.isFinite) || Math.abs(latitude) > 90 ||
          Math.abs(longitude) > 180 || accuracy <= 0 || accuracy > 200) return finish(retry);
        finish("", { consent: true, latitude, longitude, accuracy });
      }, error => finish(error.code === 1
        ? "Permission denied. No pin will be shared. You can still place your order."
        : retry), { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
    } catch { finish(retry); }
  }

  const control = <div className="co-pin">
    <label>
      <input type="checkbox" checked={locating || !!pin} onChange={e => share(e.target.checked)}
        aria-describedby="co-pin-info"/>
      Share my exact location with this seller for this order
    </label>
    <p id="co-pin-info">Optional. Only use this at the delivery address. The pin is saved with your order and
      the seller can open it in Google Maps.</p>
    <div role="status">
      {locating ? "Finding your pin… Uncheck to cancel." : pin ?
        <strong>Pin ready · Reported accuracy ±{Math.ceil(pin.accuracy)} m. Uncheck to remove.</strong> : message}
    </div>
  </div>;
  return { pin, locating, control };
}
