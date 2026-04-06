import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import CategoryScroll from "@/components/CategoryScroll";
import AboutSection from "@/components/AboutSection";
import BestSellers from "@/components/BestSellers";
import ShowcaseSection from "@/components/ShowcaseSection";
import NewArrivalsSection from "@/components/NewArrivalsSection";
import FAQSection from "@/components/FAQSection";
import ContactSection from "@/components/ContactSection";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      <HeroSection />
      <div className="relative bg-background">
        <CategoryScroll />
        <AboutSection />
        <BestSellers />
        <ShowcaseSection />
        <NewArrivalsSection />
        <FAQSection />
        <ContactSection />
        <Footer />
      </div>
    </div>
  );
};

export default Index;
