import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useNavigate } from "react-router-dom";

import categoryBaggyPants from "@/assets/category-baggy-pants.jpg";
import categoryDenimShirt from "@/assets/category-denim-shirt.jpg";
import categoryHoodies from "@/assets/category-hoodies.jpg";
import categoryLeatherJackets from "@/assets/category-leather-jackets.jpg";
import categoryChinos from "@/assets/category-chinos.jpg";
import categoryTshirts from "@/assets/category-tshirts.jpg";

const categories = [
  { name: "Baggy Pants", image: categoryBaggyPants },
  { name: "Denim Shirts", image: categoryDenimShirt },
  { name: "Hoodies", image: categoryHoodies },

  { name: "T-Shirts", image: categoryTshirts },
];

const CategoryScroll = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { ref: headRef, isVisible: headVisible } = useScrollAnimation();
  const navigate = useNavigate();

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.6;
    scrollRef.current.scrollBy({
      left: dir === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  const handleExplore = (name: string) => {
    if (name === "Denim Shirts") {
      navigate("/shop?category=denim+shirts");
    } else {
      navigate("/coming-soon");
    }
  };

  return (
    <section className="section-padding bg-background overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-end justify-between mb-10">
          <h2
            ref={headRef}
            className={`font-heading text-3xl md:text-4xl font-semibold text-foreground transition-all duration-1000 ${
              headVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            Shop by Category
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => scroll("left")}
              className="p-2.5 border border-border rounded-full hover:bg-foreground hover:text-background transition-colors duration-300"
              aria-label="Scroll left"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => scroll("right")}
              className="p-2.5 border border-border rounded-full hover:bg-foreground hover:text-background transition-colors duration-300"
              aria-label="Scroll right"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex gap-5 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-4"
        >
          {categories.map((cat, i) => (
            <div
              key={cat.name}
              className="group flex-shrink-0 w-[260px] md:w-[300px] snap-start cursor-pointer"
              style={{ animationDelay: `${i * 80}ms` }}
              onClick={() => handleExplore(cat.name)}
            >
              <div className="relative overflow-hidden aspect-[3/4] rounded-sm">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  loading="lazy"
                  width={640}
                  height={800}
                />
                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/70 via-transparent to-transparent" />
                {/* Coming Soon badge for non-denim categories */}
                {cat.name !== "Denim Shirts" && (
                  <div className="absolute top-3 right-3 bg-black/60 text-white text-[10px] font-body uppercase tracking-widest px-2 py-1 rounded-full backdrop-blur-sm">
                    Coming Soon
                  </div>
                )}
                {/* Label */}
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  <h3 className="font-heading text-lg md:text-xl font-semibold text-background tracking-wide">
                    {cat.name}
                  </h3>
                  <span className="inline-block mt-2 text-xs font-body uppercase tracking-widest text-background/80 group-hover:text-background transition-colors duration-300">
                    Explore →
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategoryScroll;
