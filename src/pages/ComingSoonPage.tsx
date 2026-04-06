import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ComingSoonPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-6 text-center">
      <div className="space-y-6 max-w-md animate-in fade-in slide-in-from-bottom-6 duration-700">
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
            <Clock className="w-10 h-10 text-muted-foreground" />
          </div>
        </div>

        <h1 className="font-heading text-4xl md:text-5xl font-bold text-foreground">
          Coming Soon
        </h1>

        <p className="text-muted-foreground font-body text-lg leading-relaxed">
          We're working hard to bring this collection to you.<br />
          Stay tuned — something special is on the way.
        </p>

        <div className="pt-4">
          <Link to="/">
            <Button className="gap-2 px-8">
              ← Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
