import { useEffect, useState, useRef } from "react";
import heroFriends from "@/assets/hero-friends.jpg";
import heroWalking from "@/assets/hero-walking.jpg";
import heroWoman from "@/assets/hero-woman.jpg";

const scrollImages = [heroWalking, heroWoman, heroWalking];

const HeroSection = () => {
  const [loaded, setLoaded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <section id="home" className="relative h-screen overflow-hidden">
      <div className="flex h-full">
        {/* Left 3/5 — static background image */}
        <div className="w-3/5 relative h-full">
          <img
            src={heroFriends}
            alt="Friends wearing denim fashion"
            className={`w-full h-full object-cover transition-all duration-[1.2s] ease-out ${
              loaded ? "opacity-100 scale-100" : "opacity-0 scale-105"
            }`}
            width={1200}
            height={800}
          />
          {/* Overlay card */}
          <div
            className={`absolute bottom-12 left-6 md:left-12 bg-background/95 backdrop-blur-sm p-8 md:p-12 max-w-md transition-all duration-1000 delay-500 ${
              loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            <span className="text-3xl text-primary leading-none">✱</span>
            <h1 className="font-heading text-4xl md:text-5xl font-semibold text-foreground mt-2 leading-tight">
              Elevate
              <br />
              Your Style
            </h1>
            <p className="text-sm font-body text-muted-foreground mt-4 leading-relaxed">
              Discover the perfect denim pieces that blend style with durability.
              Explore our handpicked collection for men and women.
            </p>
            <a href="#best-sellers" className="btn-outline-dark inline-block mt-6">
              Shop Now
            </a>
          </div>
        </div>

        {/* Right 2/5 — scrollable images */}
        <div
          ref={scrollRef}
          className="w-2/5 h-full overflow-y-auto scrollbar-hide"
        >
          {scrollImages.map((img, i) => (
            <div
              key={i}
              className={`h-full w-full transition-all duration-700 ${
                loaded ? "opacity-100" : "opacity-0"
              }`}
              style={{ transitionDelay: `${600 + i * 200}ms` }}
            >
              <img
                src={img}
                alt={`Fashion lookbook ${i + 1}`}
                className="w-full h-full object-cover"
                width={800}
                height={1200}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
