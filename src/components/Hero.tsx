import { useState } from "react";
import { ArrowRight, Menu, X, Bot, LayoutDashboard, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Glow } from "@/components/ui/glow";
import { Mockup } from "@/components/ui/mockup";
import { cn } from "@/lib/utils";

const stats = [
  { value: "20M+", label: "Businesses indexed" },
  { value: "50+", label: "Industries covered" },
  { value: "Real-time", label: "Google-powered data" },
  { value: "Free", label: "to start searching" },
];

const navLinks = ["Use Cases", "Features", "Pricing"];

function NavItem({ label }: { label: string }) {
  return (
    <a
      href={`#${label.toLowerCase().replace(" ", "-")}`}
      className="text-sm text-gray-300 hover:text-white transition-colors"
    >
      {label}
    </a>
  );
}

function MobileNavItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <a
      href={`#${label.toLowerCase().replace(" ", "-")}`}
      onClick={onClick}
      className="flex items-center justify-between border-b border-gray-800 pb-3 text-lg text-white"
    >
      <span>{label}</span>
      <ArrowRight className="h-4 w-4 text-gray-400" />
    </a>
  );
}

const Hero = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-hidden bg-black">
      {/* Noise texture */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-noise opacity-[0.15]" />

      {/* Glow behind mockup */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <Glow
          variant="above"
          className="animate-appear-zoom opacity-0 [animation-delay:900ms]"
        />
      </div>

      {/* Content */}
      <div className="relative z-10">

        {/* ── Nav ───────────────────────────────────────── */}
        <nav className="container mx-auto flex items-center justify-between px-4 py-4 mt-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black">
              <Bot className="h-4 w-4" />
            </div>
            <span className="text-xl font-bold text-white tracking-tight">LeadHQ</span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((l) => <NavItem key={l} label={l} />)}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/dashboard">
              <button className="flex items-center gap-2 h-10 rounded-full border border-gray-700 px-5 text-sm text-white hover:bg-white/10 transition-colors">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
            </Link>
            <button
              onClick={() => document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" })}
              className="h-10 rounded-full bg-white px-6 text-sm font-semibold text-black hover:bg-white/90 transition-colors"
            >
              Search Free
            </button>
          </div>

          <button className="md:hidden p-1" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen
              ? <X className="h-6 w-6 text-white" />
              : <Menu className="h-6 w-6 text-white" />}
          </button>
        </nav>

        {/* Mobile menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ y: "-100%" }}
              animate={{ y: 0 }}
              exit={{ y: "-100%" }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="fixed inset-0 z-50 flex flex-col gap-6 p-6 bg-black/97 md:hidden"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
                    <Bot className="h-4 w-4 text-black" />
                  </div>
                  <span className="text-xl font-bold text-white">LeadHQ</span>
                </div>
                <button onClick={() => setMobileOpen(false)}>
                  <X className="h-6 w-6 text-white" />
                </button>
              </div>
              <div className="flex flex-col gap-4 mt-4">
                {navLinks.map((l) => (
                  <MobileNavItem key={l} label={l} onClick={() => setMobileOpen(false)} />
                ))}
              </div>
              <div className="mt-auto flex flex-col gap-3">
                <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                  <button className="w-full h-12 rounded-full border border-gray-700 text-white text-sm font-medium">
                    Go to Dashboard
                  </button>
                </Link>
                <button
                  onClick={() => { setMobileOpen(false); document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" }); }}
                  className="w-full h-12 rounded-full bg-white text-black text-sm font-semibold"
                >
                  Search Free Leads
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Hero body ─────────────────────────────────── */}
        <div className="relative mx-auto max-w-[1280px] px-4 flex flex-col items-center gap-6 pt-12 pb-0 text-center lg:gap-10">

          {/* Badge */}
          <div className={cn(
            "animate-appear opacity-0 [animation-delay:0ms]",
            "flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 backdrop-blur-sm border border-white/10",
          )}>
            <Zap className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-sm font-medium text-white">Powered by Google Places — live business data</span>
          </div>

          {/* Headline */}
          <h1
            className={cn(
              "animate-appear opacity-0 [animation-delay:150ms]",
              "inline-block max-w-4xl",
              "bg-gradient-to-b from-white via-white/90 to-white/50",
              "bg-clip-text text-transparent",
              "text-5xl font-bold tracking-tight sm:text-6xl md:text-7xl lg:text-8xl",
              "leading-[1.05]",
              "drop-shadow-[0_0_30px_rgba(56,189,248,0.15)]",
            )}
          >
            Find clients ready to{" "}
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
              buy your services
            </span>
          </h1>

          {/* Description */}
          <p
            className={cn(
              "animate-appear opacity-0 [animation-delay:300ms]",
              "max-w-[560px]",
              "text-base sm:text-lg md:text-xl",
              "text-gray-400 font-medium leading-relaxed",
            )}
          >
            Search any industry and city. Get structured, verified business data —
            names, phones, emails, websites and Google ratings — ready to export and outreach.
          </p>

          {/* CTAs */}
          <div className="animate-appear opacity-0 [animation-delay:450ms] flex flex-wrap justify-center gap-4">
            <button
              onClick={() => document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" })}
              className="h-12 rounded-full bg-white px-8 text-sm font-semibold text-black hover:bg-white/90 transition-colors shadow-lg shadow-white/10"
            >
              Start Searching Free
            </button>
            <Link to="/dashboard">
              <button className="h-12 rounded-full border border-gray-700 px-8 text-sm font-medium text-white hover:bg-white/10 transition-colors">
                Open Dashboard
              </button>
            </Link>
          </div>

          {/* Stats */}
          <div className="animate-appear opacity-0 [animation-delay:600ms] w-full max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-6 pt-2">
            {stats.map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* Mockup */}
          <div className="w-full pt-10 px-0 sm:px-4 lg:px-8">
            <Mockup
              className={cn(
                "animate-appear opacity-0 [animation-delay:700ms]",
                "shadow-[0_0_80px_-12px_rgba(56,189,248,0.25)]",
                "border-white/10",
              )}
            >
              <img
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1248&q=80"
                alt="Lead finder dashboard showing verified business data"
                width={1248}
                height={765}
                className="w-full h-auto"
                loading="eager"
                decoding="async"
              />
            </Mockup>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Hero;
