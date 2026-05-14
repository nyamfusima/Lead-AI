import { motion } from "framer-motion";
import {
  Globe, Phone, Star, Download, Mail, CheckCircle2,
  Code2, Megaphone, Bot, PenTool, BarChart3, Smartphone,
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
    <section className="bg-white">

      {/* ── Who it's for ────────────────────────────────── */}
      <div className="container mx-auto max-w-6xl px-4 py-24" id="use-cases">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Who it's for</p>
          <h2 className="text-4xl font-bold text-foreground">
            Built for every freelancer<br className="hidden sm:block" /> who sells to local businesses
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Whatever your service, LeadHQ surfaces businesses that need exactly what you offer.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {freelancers.map(({ icon: Icon, title, desc }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.07 }}
              className="group rounded-2xl border bg-white p-6 hover:border-black hover:shadow-md transition-all"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-black text-white group-hover:scale-110 transition-transform">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── What you get — dark strip ────────────────────── */}
      <div className="bg-black" id="features">
        <div className="container mx-auto max-w-6xl px-4 py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-14"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">Structured data</p>
            <h2 className="text-4xl font-bold text-white">
              Every field you need to<br className="hidden sm:block" /> close the deal
            </h2>
            <p className="mt-4 text-gray-400 max-w-xl mx-auto">
              No scraping, no guesswork. Verified data from Google Places — exported clean and ready to use.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {dataPoints.map(({ icon: Icon, label, sub }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.07 }}
                className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 hover:bg-white/10 transition-colors"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-semibold text-white">{label}</p>
                  <p className="text-sm text-gray-400 mt-0.5">{sub}</p>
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
