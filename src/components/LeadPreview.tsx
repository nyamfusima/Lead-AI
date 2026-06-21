import { motion } from "framer-motion";
import {
  Globe, Phone, Star, Download, Mail, CheckCircle2,
  Code2, Megaphone, Bot, BarChart3, Smartphone,
} from "lucide-react";

const freelancers = [
  { icon: Globe,      title: "Web Designers",          desc: "Find businesses with no website and offer to build one." },
  { icon: Bot,        title: "Automation Freelancers",  desc: "Spot businesses buried in manual work and sell them time back." },
  { icon: BarChart3,  title: "SEO Agencies",            desc: "Target businesses with weak or zero online presence." },
  { icon: Megaphone,  title: "Marketing Agencies",      desc: "Find businesses that have never run a digital ad." },
  { icon: Code2,      title: "App Developers",          desc: "Pitch custom software to businesses still using spreadsheets." },
  { icon: Smartphone, title: "Social Media Managers",   desc: "Find businesses with no social strategy and step in." },
];

const dataPoints = [
  { icon: Phone,        label: "Phone number",         sub: "Call or text directly" },
  { icon: Mail,         label: "Email address",        sub: "Where publicly available" },
  { icon: Globe,        label: "Website link",         sub: "Or flagged as missing" },
  { icon: Star,         label: "Google rating",        sub: "With review count" },
  { icon: CheckCircle2, label: "Verified business",    sub: "Pulled from Google Places" },
  { icon: Download,     label: "Export-ready",         sub: "CSV or Google Sheets" },
];

const LeadPreview = () => {
  return (
    <section className="bg-background">

      {/* ── Who it's for ────────────────────────────────── */}
      <div className="container mx-auto max-w-6xl px-4 py-24" id="use-cases">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-14 text-center"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand">Who it's for</p>
          <h2 className="text-4xl font-bold tracking-tight text-foreground">
            Built for every freelancer<br className="hidden sm:block" /> who sells to local businesses
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Whatever your service, AutoReach surfaces businesses that need exactly what you offer.
          </p>
        </motion.div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {freelancers.map(({ icon: Icon, title, desc }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.07 }}
              className="group rounded-2xl border border-border bg-card p-6 transition-all hover:border-brand/40 hover:shadow-lg hover:shadow-brand/5"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25 transition-transform group-hover:scale-110">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mb-1 font-semibold text-foreground">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── What you get ─────────────────────────────────── */}
      <div className="relative overflow-hidden border-t border-border bg-muted/30" id="features">
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[42rem] max-w-full -translate-x-1/2 rounded-[50%] bg-brand/10 blur-3xl" />
        <div className="container relative mx-auto max-w-6xl px-4 py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-14 text-center"
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand">Structured data</p>
            <h2 className="text-4xl font-bold tracking-tight text-foreground">
              Every field you need to<br className="hidden sm:block" /> close the deal
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              No scraping, no guesswork. Verified data from Google Places, exported clean and ready to use.
            </p>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dataPoints.map(({ icon: Icon, label, sub }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.07 }}
                className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-brand/40"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">{label}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

    </section>
  );
};

export default LeadPreview;
