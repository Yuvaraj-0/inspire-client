import { ArrowRight, ArrowUpRight, LockKeyhole, Search, ShoppingBag, UserRound } from "lucide-react";
import handbag from "./aurea.webp";
import pendant from "@/assets/studio/pendant.webp";
import sunglasses from "@/assets/studio/tortoise.webp";
import pearl from "@/assets/studio/pearl.webp";
import ring from "@/assets/studio/ring.webp";

const salesTrend = "M2 41 C14 41 18 31 25 31 S34 37 43 36 S57 18 66 20 S76 27 84 27 S97 15 105 15 S115 23 123 23 C134 23 138 10 147 11 S157 17 165 15 S177 5 187 3";

// A fictional shop keeps the illustration independent of tenant and sales data.
export default function StoreIllustration() {
  return (
    <div className="tv-demo" role="img" aria-label="Sample accessories store with an example order and sales chart">
      <div className="tv-window" aria-hidden="true">
        <div className="tv-browser">
          <i /><i /><i />
          <span><LockKeyhole /> aurea.store</span>
        </div>
        <div className="tv-shop-nav">
          <b>AURÉA</b>
          <span>Shop</span><span>Collections</span><span>About</span>
          <Search /><UserRound /><ShoppingBag />
        </div>
        <div className="tv-shop-cover">
          <img src={handbag} alt="" width="1480" height="616" />
          <div>
            <span>Everyday<br />Elegance</span>
            <small>Shop now <ArrowRight /></small>
          </div>
        </div>
        <div className="tv-arrivals">
          <div>New arrivals <span>View all <ArrowRight /></span></div>
          <div className="tv-items">
            {[pendant, sunglasses, ring, pearl].map((src) => <img key={src} src={src} alt="" />)}
          </div>
        </div>
      </div>
      <div className="tv-order" aria-hidden="true">
        <span><ShoppingBag /></span>
        <div>New order<strong>₹2,499</strong></div>
        <i />
      </div>
      <div className="tv-sales" aria-hidden="true">
        <div>Total sales</div>
        <strong>₹48,250 <span><ArrowUpRight />24%</span></strong>
        <svg className="tv-chart" viewBox="0 0 190 52" fill="none">
          <defs>
            <linearGradient id="tv-chart-fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#24c383" stopOpacity=".32" />
              <stop offset="1" stopColor="#24c383" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={salesTrend + " L187 52 H2Z"}
            fill="url(#tv-chart-fill)" />
          <path d={salesTrend}
            stroke="#039668" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
