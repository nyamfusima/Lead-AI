"use client";

import { useState } from "react";
import { ArrowRight, Menu, X, Bot, LayoutDashboard } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";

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
      {/* Gradient blobs */}
      <div className="pointer-events-none flex flex-col items-end absolute -right-60 -top-10 blur-xl z-0">
        <div className="h-[10rem] rounded-full w-[60rem] bg-gradient-to-b blur-[6rem] from-purple-600 to-sky-600" />
        <div className="h-[10rem] rounded-full w-[90rem] bg-gradient-to-b blur-[6rem] from-pink-900 to-yellow-400" />
        <div className="h-[10rem] rounded-full w-[60rem] bg-gradient-to-b blur-[6rem] from-yellow-600 to-sky-500" />
      </div>
      <div className="pointer-events-none absolute inset-0 z-0 bg-noise opacity-[0.15]" />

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

          {/* Desktop nav */}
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

          {/* Mobile toggle */}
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

        {/* ── Badge ─────────────────────────────────────── */}
        <div className="mx-auto mt-10 flex max-w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-2 backdrop-blur-sm border border-white/10">
          <span className="text-sm font-medium text-white">Verified leads for every freelancer</span>
          <ArrowRight className="h-4 w-4 text-white" />
        </div>

        {/* ── Headline ──────────────────────────────────── */}
        <div className="container mx-auto mt-10 px-4 text-center">
          <h1 className="mx-auto max-w-4xl text-5xl font-bold leading-tight text-white md:text-6xl lg:text-7xl">
            Find clients ready to{" "}
            <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-yellow-400 bg-clip-text text-transparent">
              buy your services
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-300 leading-relaxed">
            Search any industry and city. Get structured, verified business data —
            names, phones, websites, emails and Google ratings — ready to export and outreach.
          </p>

          {/* CTAs */}
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              onClick={() => document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" })}
              className="h-12 rounded-full bg-white px-8 text-base font-semibold text-black hover:bg-white/90 transition-colors"
            >
              Start Searching Free
            </button>
            <Link to="/dashboard">
              <button className="h-12 rounded-full border border-gray-600 px-8 text-base font-medium text-white hover:bg-white/10 transition-colors">
                Open Dashboard
              </button>
            </Link>
          </div>

          {/* ── Stats ─────────────────────────────────── */}
          <div className="mx-auto mt-16 max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-6">
            {stats.map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-xs text-gray-400 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* ── Hero image ────────────────────────────── */}
          <div className="relative mx-auto my-16 w-full max-w-5xl">
            <div className="absolute inset-0 rounded-xl bg-white blur-[8rem] opacity-10" />
            <img
              src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1920&q=80"
              alt="Business leads dashboard"
              className="relative w-full h-auto rounded-xl shadow-2xl border border-white/10 opacity-90"
            />
            {/* overlay gradient so bottom fades into page */}
            <div className="absolute bottom-0 left-0 right-0 h-32 rounded-b-xl bg-gradient-to-t from-black to-transparent" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Hero;
