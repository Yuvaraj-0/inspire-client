import { CookieSettings } from "@/components/CookieConsent";

const Footer = () => {
  return (
    <footer className="bg-foreground text-background/70 px-6 md:px-12 lg:px-20 py-12">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start gap-8">
        <div>
          <h3 className="font-heading text-xl font-semibold text-background mb-2">J. Garcia</h3>
          <p className="font-body text-sm text-background/60">Premium Denim Since 2020</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-8 text-sm font-body">
          <div className="space-y-2">
            <p className="text-background font-medium mb-3">Shop</p>
            <a href="#" className="block hover:text-background transition-colors">Jackets</a>
            <a href="#" className="block hover:text-background transition-colors">Jeans</a>
            <a href="#" className="block hover:text-background transition-colors">Clothing</a>
          </div>
          <div className="space-y-2">
            <p className="text-background font-medium mb-3">Company</p>
            <a href="#" className="block hover:text-background transition-colors">About Us</a>
            <a href="#" className="block hover:text-background transition-colors">Contact</a>
            <CookieSettings />
            <a href="#" className="block hover:text-background transition-colors">FAQ</a>
          </div>
          <div className="space-y-2">
            <p className="text-background font-medium mb-3">Follow Us</p>
            <a href="#" className="block hover:text-background transition-colors">Instagram</a>
            <a href="#" className="block hover:text-background transition-colors">Facebook</a>
            <a href="#" className="block hover:text-background transition-colors">Twitter</a>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto border-t border-background/20 mt-10 pt-6">
        <p className="font-body text-xs text-background/50 text-center">
          © 2026 J. Garcia. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
