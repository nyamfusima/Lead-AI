import { Button } from "@/components/ui/button";
import { Bot } from "lucide-react";
import { Link } from "react-router-dom";

const Navbar = () => {
  return (
    <nav className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50">
      <div className="container mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold text-foreground tracking-tight">AutoReach</span>
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">AI Prospecting</span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <a href="#services" className="hover:text-foreground transition-colors">Services</a>
          <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          <a href="#how-it-works" className="hover:text-foreground transition-colors">How it works</a>
        </div>

        <Link to="/dashboard">
          <Button size="sm" className="text-sm">
            Dashboard
          </Button>
        </Link>
      </div>
    </nav>
  );
};

export default Navbar;
