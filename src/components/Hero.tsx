import { useState } from "react";
import { ArrowRight, Menu, X, Bot } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Glow } from "@/components/ui/glow";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const stats = [
  { value: "20M+", label: "Businesses indexed" },
  { value: "50+", label: "Industries covered" },
  { value: "Real-time", label: "Google-powered data" },
  { value: "Free", label: "to start searching" },
];

const navLinks = ["Use Cases", "Features", "Pricing"];

const scrollToSearch = () =>
  document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" });

function NavItem({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <a
      href={`#${label.toLowerCase().replace(" ", "-")}`}
      onClick={onClick}
      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {label}
    </a>
  );
}

const Hero = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div
      className="relative overflow-hidden bg-background"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      {/* Faint grid + brand glow backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-grid mask-radial-faded opacity-70" />
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Glow variant="above" className="animate-appear-zoom opacity-0 [animation-delay:900ms]" />
      </div>

      {/* Content */}
      <div className="relative z-10">
        {/* ── Nav ───────────────────────────────────────────── */}
        <header className="border-b border-border/60 bg-background/70 backdrop-blur-xl">
          <nav className="mx-auto max-w-7xl px-6 py-4">
            <div className="relative flex items-center justify-between">
              {/* Brand */}
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
                  <Bot className="h-5 w-5" />
                </div>
                <span className="text-xl font-semibold tracking-tight text-foreground">AutoReach</span>
              </div>

              {/* Centered links */}
              <div className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-8 md:flex">
                {navLinks.map((l) => (
                  <NavItem key={l} label={l} />
                ))}
              </div>

              {/* Right actions */}
              <div className="hidden items-center gap-2 md:flex">
                <Link to="/dashboard">
                  <Button variant="ghost" size="sm" className="text-foreground/80">
                    Sign in
                  </Button>
                </Link>
                <Button variant="gradient" size="sm" onClick={scrollToSearch}>
                  Search Free
                </Button>
              </div>

              {/* Mobile toggle */}
              <button
                type="button"
                className="p-1 text-foreground md:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </nav>

          {/* Mobile menu */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="border-t border-border/60 bg-background/95 backdrop-blur-xl md:hidden"
              >
                <div className="flex flex-col gap-4 px-6 py-4">
                  {navLinks.map((l) => (
                    <NavItem key={l} label={l} onClick={() => setMobileOpen(false)} />
                  ))}
                  <div className="flex flex-col gap-2 border-t border-border/60 pt-4">
                    <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                      <Button variant="ghost" size="sm" className="w-full justify-start text-foreground/80">
                        Sign in
                      </Button>
                    </Link>
                    <Button
                      variant="gradient"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setMobileOpen(false);
                        scrollToSearch();
                      }}
                    >
                      Search Free
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* ── Hero body ─────────────────────────────────────── */}
        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-6 pb-24 pt-20 text-center md:pt-28">
          {/* Headline */}
          <h1
            className={cn(
              "animate-appear opacity-0 [animation-delay:150ms]",
              "max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl",
              "leading-[1.1] sm:leading-[1.1]",
              "bg-gradient-to-b from-foreground via-foreground/90 to-muted-foreground bg-clip-text text-transparent",
              "drop-shadow-sm",
            )}
          >
            Find clients ready to
            <br />
            buy your services
          </h1>

          {/* Description */}
          <p className="mb-10 mt-6 max-w-2xl animate-appear text-base font-medium text-muted-foreground opacity-0 [animation-delay:300ms] md:text-lg">
            Search any industry and city. Get structured, verified business data: names, phones,
            emails, websites and Google ratings, all ready to export for your outreach.
          </p>

          {/* CTA */}
          <div className="z-10 mb-16 flex animate-appear flex-col items-center gap-3 opacity-0 [animation-delay:450ms] sm:flex-row">
            <Button
              variant="gradient"
              size="lg"
              onClick={scrollToSearch}
              aria-label="Start searching for leads"
            >
              Start Searching Free
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Link to="/dashboard">
              <Button variant="ghost" size="lg" className="text-foreground/80">
                Open your dashboard
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="grid w-full max-w-2xl animate-appear grid-cols-2 gap-6 opacity-0 [animation-delay:600ms] sm:grid-cols-4">
            {stats.map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-2xl font-bold text-transparent">
                  {value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Hero;
