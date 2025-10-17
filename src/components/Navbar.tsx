import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

const Navbar = () => {
  return (
    <nav className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Search className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold text-foreground">Webwise LeadFinder</span>
        </div>
        <Button variant="outline">Login / Sign Up</Button>
      </div>
    </nav>
  );
};

export default Navbar;
