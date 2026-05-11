import { motion } from "framer-motion";
import { BorderBeam } from "@/components/ui/border-beam";
import { Badge } from "@/components/ui/badge";
import { PhoneCall, MessageSquareText, Zap } from "lucide-react";

const stats = [
  { label: "Businesses Identified", value: "12,000+" },
  { label: "Avg. Leads Missed / Mo", value: "47" },
  { label: "Setup Time", value: "< 1 day" },
];

const signals = [
  { icon: PhoneCall, label: "Missing calls after hours" },
  { icon: MessageSquareText, label: "No FAQ automation" },
  { icon: Zap, label: "High manual workload" },
];

const Hero = () => {
  return (
    <section className="relative py-24 px-4 overflow-hidden">
      {/* Background gradient blobs */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-violet-500/5 blur-3xl" />
      </div>

      <div className="container mx-auto max-w-5xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="space-y-6"
        >
          <Badge variant="outline" className="px-4 py-1.5 text-xs font-medium tracking-wide uppercase gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
            AI Automation Prospecting
          </Badge>

          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1]">
            Find businesses that{" "}
            <span className="bg-gradient-to-r from-primary via-violet-500 to-primary/70 bg-clip-text text-transparent">
              need automation
            </span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Discover local businesses losing revenue to missed calls and manual work.
            Offer them AI receptionists, FAQ bots, and lead-capture automation — and close deals faster.
          </p>

          {/* Signal chips */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {signals.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm text-muted-foreground shadow-sm"
              >
                <Icon className="h-4 w-4 text-primary shrink-0" />
                {label}
              </div>
            ))}
          </div>
        </motion.div>

        {/* Stats card with BorderBeam */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.2 }}
          className="relative mt-14 mx-auto max-w-2xl rounded-2xl border bg-card p-8 shadow-sm"
        >
          <BorderBeam size={250} duration={12} colorFrom="#6366f1" colorTo="#a855f7" />
          <div className="grid grid-cols-3 gap-6 divide-x">
            {stats.map(({ label, value }) => (
              <div key={label} className="px-4 first:pl-0 last:pr-0 text-center">
                <div className="text-3xl font-bold text-foreground">{value}</div>
                <div className="mt-1 text-xs text-muted-foreground leading-snug">{label}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
