import aboutStore from "@/assets/about-store.jpg";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const AboutSection = () => {
  const { ref: textRef, isVisible: textVisible } = useScrollAnimation();
  const { ref: imgRef, isVisible: imgVisible } = useScrollAnimation();

  return (
    <section id="about-us" className="section-padding">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        <div
          ref={textRef}
          className={`transition-all duration-1000 ${
            textVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="text-xs font-body tracking-widest uppercase text-muted-foreground mb-3">
            High Quality Denim Apparel
          </p>
          <h2 className="font-heading text-3xl md:text-4xl font-semibold text-foreground mb-6">
            About
          </h2>
          <p className="font-body text-muted-foreground leading-relaxed">
            At J. Garcia, we are passionate about denim and offer a carefully curated range of
            high-quality jeans, jackets, and apparel. Our focus is on delivering classic cuts,
            trendy designs, and durable washes to provide our customers with the best in denim
            fashion. Step into our world of denim elegance and discover the perfect pieces to
            elevate your style.
          </p>
          <a href="#" className="btn-outline-dark inline-block mt-8">
            Learn More
          </a>
        </div>
        <div
          ref={imgRef}
          className={`overflow-hidden transition-all duration-1000 delay-200 ${
            imgVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
          }`}
        >
          <img
            src={aboutStore}
            alt="J. Garcia denim store"
            className="w-full h-80 md:h-96 object-cover"
            loading="lazy"
            width={800}
            height={600}
          />
        </div>
      </div>
    </section>
  );
};

export default AboutSection;
