// Only a real checkout needs the provider script. A local plan preview never loads it.
let loading: Promise<void> | undefined;
export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => {
        script.remove();
        loading = undefined;
        reject(new Error("Checkout could not load. Try again."));
      };
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => window.Razorpay ? resolve() : fail();
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  return loading;
}
