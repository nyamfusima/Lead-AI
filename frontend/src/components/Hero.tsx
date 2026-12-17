import { Logo } from "@/components/brand/Logo";
import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Product facts only: no invented usage numbers.
const stats = [
  { value: "Google Places", label: "Live business listings" },
  { value: "No website?", label: "Flagged automatically" },
  { value: "CSV & Sheets", label: "One-click export" },
  { value: "Free", label: "to start searching" },
];

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#workflow" },
  { label: "Pricing", href: "#pricing" },
];

const scrollToSearch = () =>
  document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" });

function NavItem({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      className="text-sm font-medium text-foreground/70 transition-colors hover:text-foreground"
    >
      {label}
    </a>
  );
}

const Hero = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative overflow-hidden bg-background">
      {/* Background: subtle grid pattern */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(226,232,240,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(226,232,240,0.05)_1px,transparent_1px)] bg-[size:40px_40px]" />
      
      {/* Blue accent glow (top right) */}
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-gradient-to-br from-blue-500/20 to-transparent blur-3xl" />

      {/* Content */}
      <div className="relative z-10">
        {/* ── Navigation ───────────────────────────────────── */}
        <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-2xl">
          <nav className="mx-auto max-w-7xl px-6 py-4">
            <div className="flex items-center justify-between">
              {/* Logo */}
              <Link to="/" className="flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="AutoReach home">
                <Logo height={28} />
              </Link>

              {/* Desktop nav */}
              <div className="hidden items-center gap-8 md:flex">
                {navLinks.map((link) => (
                  <NavItem key={link.label} {...link} />
                ))}
              </div>

              {/* CTA buttons */}
              <div className="hidden items-center gap-3 md:flex">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/login?signup=1">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                    Get started
                  </Button>
                </Link>
              </div>

              {/* Mobile menu button */}
              <button
                type="button"
                className="p-1.5 text-foreground md:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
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
                className="border-t border-border/40 bg-background/95 backdrop-blur-xl md:hidden"
              >
                <div className="space-y-3 px-6 py-4">
                  {navLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="block text-sm font-medium text-foreground/70 hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  ))}
                  <div className="flex flex-col gap-2 border-t border-border/40 pt-3">
                    <Link to="/login" onClick={() => setMobileOpen(false)}>
                      <Button variant="outline" size="sm" className="w-full">
                        Sign in
                      </Button>
                    </Link>
                    <Link to="/login?signup=1" onClick={() => setMobileOpen(false)}>
                      <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700">
                        Get started
                      </Button>
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* ── Hero Section ──────────────────────────────────── */}
        <section className="relative mx-auto max-w-6xl px-5 py-14 sm:px-6 md:py-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-8"
          >
            {/* Headline */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/40 px-3 py-1.5 backdrop-blur-sm">
                <div className="h-2 w-2 rounded-full bg-success" />
                <span className="text-xs font-medium text-foreground/80">
                  Real businesses. Real data. Real opportunities.
                </span>
              </div>

              <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
                Find better clients.
                <br />
                <span className="text-brand-gradient">
                  Spend less time prospecting.
                </span>
              </h1>

              <p className="max-w-2xl text-base text-foreground/70 sm:text-lg">
                Discover businesses, uncover opportunities and create personalised pitches without spending hours researching potential clients.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Button
                size="lg"
                className="w-full font-semibold sm:w-auto"
                onClick={scrollToSearch}
              >
                Start searching free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Link to="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full">
                  Open dashboard
                </Button>
              </Link>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 pt-4 sm:grid-cols-4 md:pt-12">
              {stats.map((stat) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="space-y-2"
                >
                  <p className="text-lg font-bold leading-tight text-foreground sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="text-xs text-foreground/60">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Real product screenshot (sample data) */}
          <motion.figure
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="mt-16 md:mt-20"
          >
            <div className="overflow-hidden rounded-2xl border bg-card p-1.5 shadow-lg ring-1 ring-primary/5">
              <img
                src="/screenshots/dashboard-overview.png"
                alt="AutoReach dashboard showing lead acquisition chart, pipeline donut and prospect stats"
                width={1440}
                height={900}
                loading="eager"
                className="w-full rounded-xl border"
              />
            </div>
            <figcaption className="mt-3 text-center text-xs text-muted-foreground">
              The AutoReach workspace. Screenshot uses sample data.
            </figcaption>
          </motion.figure>
        </section>
      </div>
    </div>
  );
};

export default Hero;
