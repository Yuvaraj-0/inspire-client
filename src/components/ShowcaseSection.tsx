import showcaseMen from "@/assets/showcase-men.jpg";
import showcaseWomen from "@/assets/showcase-women.jpg";
import newArrivals from "@/assets/new-arrivals.jpg";
import aboutStore from "@/assets/about-store.jpg";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const showcaseItems = [
  { title: "Men's Collection", desc: "Explore our exclusive range of denim styles for men, from classic cuts to modern designs.", image: showcaseMen },
  { title: "Women's Collection", desc: "Indulge in our diverse selection of denim apparel for women, featuring contemporary trends.", image: showcaseWomen },
  { title: "New Arrivals", desc: "Check out our latest denim arrivals, showcasing the newest trends and timeless styles.", image: newArrivals },
  { title: "Limited Editions", desc: "Discover our limited edition denim pieces, crafted with precision and exclusive style.", image: aboutStore },
];

const ShowcaseSection = () => {
  const { ref: headRef, isVisible: headVisible } = useScrollAnimation();
  const { ref: gridRef, isVisible: gridVisible } = useScrollAnimation(0.1);

  return (
    <section className="section-padding">
      <div className="max-w-7xl mx-auto">
        <h2
          ref={headRef}
          className={`font-heading text-3xl md:text-4xl font-semibold text-foreground text-center mb-12 transition-all duration-1000 ${
            headVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          Our Denim Showcase
        </h2>
        <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {showcaseItems.map((item, i) => (
            <div
              key={item.title}
              className={`group cursor-pointer transition-all duration-700 ${
                gridVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: gridVisible ? `${i * 120}ms` : "0ms" }}
            >
              <div className="overflow-hidden aspect-[3/4] relative">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                  width={600}
                  height={700}
                />
                <div className="absolute inset-0 bg-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-6">
                  <span className="text-background font-body text-sm uppercase tracking-widest">
                    Explore
                  </span>
                </div>
              </div>
              <h3 className="font-heading text-lg font-semibold text-foreground mt-4">
                {item.title}
              </h3>
              <p className="font-body text-sm text-muted-foreground mt-2 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ShowcaseSection;
