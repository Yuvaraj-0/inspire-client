import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "Quality Assurance",
    answer: "We ensure that every denim piece undergoes strict quality checks to meet our high standards of craftsmanship.",
  },
  {
    question: "Returns and Exchanges",
    answer: "Learn about our hassle-free return and exchange policies to guarantee customer satisfaction.",
  },
  {
    question: "Shipping Information",
    answer: "Get details on our shipping process, delivery times, and shipping options available for your orders.",
  },
  {
    question: "Care Instructions",
    answer: "Discover the best practices to care for your denim apparel and maintain their quality over time.",
  },
];

const FAQSection = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="section-padding">
      <div className="max-w-3xl mx-auto">
        <h2 className="font-heading text-3xl md:text-4xl font-semibold text-foreground text-center mb-4">
          FAQ
        </h2>
        <p className="font-body text-muted-foreground text-center mb-12">
          Find answers to common questions about our denim products, services, and more.
        </p>
        <div className="space-y-0 border-t border-border">
          {faqs.map((faq, i) => (
            <div key={faq.question} className="border-b border-border">
              <button
                className="w-full flex items-center justify-between py-5 text-left"
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
              >
                <span className="font-heading text-lg font-medium text-foreground">
                  {faq.question}
                </span>
                <ChevronDown
                  className={`w-5 h-5 text-muted-foreground transition-transform duration-300 ${
                    openIndex === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  openIndex === i ? "max-h-40 pb-5" : "max-h-0"
                }`}
              >
                <p className="font-body text-sm text-muted-foreground leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
