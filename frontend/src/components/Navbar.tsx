import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const Navbar = () => {
  return (
    <nav className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50">
      <div className="container mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
        <Link to="/" aria-label="AutoReach home"><Logo height={28} /></Link>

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
