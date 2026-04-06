import newArrivals from "@/assets/new-arrivals.jpg";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const NewArrivalsSection = () => {
  const { ref: textRef, isVisible: textVisible } = useScrollAnimation();
  const { ref: imgRef, isVisible: imgVisible } = useScrollAnimation();

  return (
    <section className="section-padding bg-card">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        <div
          ref={textRef}
          className={`transition-all duration-1000 ${
            textVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="text-xs font-body tracking-widest uppercase text-muted-foreground mb-3">
            New Arrivals
          </p>
          <h2 className="font-heading text-3xl md:text-4xl font-semibold text-foreground mb-6">
            New Jeans Arrivals
          </h2>
          <p className="font-body text-muted-foreground leading-relaxed">
            From iconic classics to fresh new washes, we've got the perfect fit for every vibe.
            Premium quality, unbeatable style—don't miss out. These must-have drops won't stay
            in stock for long! Discover the latest denim trends and styles. Limited stock available!
          </p>
          <a href="#" className="btn-outline-dark inline-block mt-8">
            Shop Jeans
          </a>
        </div>
        <div
          ref={imgRef}
          className={`overflow-hidden transition-all duration-1000 delay-200 ${
            imgVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
          }`}
        >
          <img
            src={newArrivals}
            alt="New jeans arrivals stacked"
            className="w-full h-full object-cover"
            loading="lazy"
            width={800}
            height={600}
          />
        </div>
      </div>
    </section>
  );
};

export default NewArrivalsSection;
