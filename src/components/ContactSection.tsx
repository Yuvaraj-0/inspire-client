import { useState } from "react";
import contactBg from "@/assets/contact-bg.jpg";
import { toast } from "@/hooks/use-toast";

const ContactSection = () => {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName || !form.lastName || !form.email || !form.message) return;
    
    setSending(true);
    try {
      const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";
      const res = await fetch(`${API_BASE}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error("Failed to send");
      
      toast({ title: "Message Sent!", description: "We will get back to you shortly." });
      setForm({ firstName: "", lastName: "", email: "", message: "" });
    } catch (err) {
      toast({ title: "Error", description: "Could not send message. Please try again later.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="relative">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${contactBg})` }}
      />
      <div className="absolute inset-0 bg-foreground/70" />
      <div className="relative section-padding">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-heading text-3xl md:text-4xl font-semibold text-background mb-4">
            Contact Us
          </h2>
          <p className="font-body text-sm text-background/80 mb-10 leading-relaxed">
            Have questions or feedback? Feel free to reach out to us. We value your input and
            are always here to assist you with any inquiries you may have.
          </p>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div>
              <label className="block text-xs font-body text-background/80 mb-1.5 tracking-wide uppercase">
                First name *
              </label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full bg-transparent border-b border-background/40 text-background font-body text-sm py-2 focus:outline-none focus:border-background transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-body text-background/80 mb-1.5 tracking-wide uppercase">
                Last name *
              </label>
              <input
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full bg-transparent border-b border-background/40 text-background font-body text-sm py-2 focus:outline-none focus:border-background transition-colors"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-body text-background/80 mb-1.5 tracking-wide uppercase">
                Email *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-transparent border-b border-background/40 text-background font-body text-sm py-2 focus:outline-none focus:border-background transition-colors"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-body text-background/80 mb-1.5 tracking-wide uppercase">
                Message
              </label>
              <textarea
                rows={3}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full bg-transparent border-b border-background/40 text-background font-body text-sm py-2 focus:outline-none focus:border-background transition-colors resize-none"
              />
            </div>
            <div className="sm:col-span-2 text-center mt-4">
              <button type="submit" disabled={sending} className="btn-outline-light disabled:opacity-50">
                {sending ? "Sending..." : "Submit"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
