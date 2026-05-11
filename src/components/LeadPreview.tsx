import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BorderBeam } from "@/components/ui/border-beam";
import { PhoneCall, MessageSquareText, Zap, Users, TrendingUp, Clock } from "lucide-react";
import { motion } from "framer-motion";

const services = [
  {
    icon: PhoneCall,
    title: "AI Receptionist",
    description:
      "Answer every call 24/7. Book appointments, qualify leads, and handle FAQs — without a human on the line.",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
    beam: { colorFrom: "#3b82f6", colorTo: "#06b6d4" },
  },
  {
    icon: MessageSquareText,
    title: "FAQ Chatbot",
    description:
      "Embed a smart chat widget that handles repetitive questions instantly, freeing up staff for real work.",
    color: "text-violet-500",
    bg: "bg-violet-500/10",
    beam: { colorFrom: "#8b5cf6", colorTo: "#ec4899" },
  },
  {
    icon: Zap,
    title: "Lead Capture Automation",
    description:
      "Capture every inquiry from calls, forms, and chat — then automatically follow up before leads go cold.",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    beam: { colorFrom: "#f59e0b", colorTo: "#ef4444" },
  },
];

const painPoints = [
  { icon: Clock, text: "Missing after-hours calls" },
  { icon: Users, text: "Staff overwhelmed with repetitive questions" },
  { icon: TrendingUp, text: "Leads slipping through the cracks" },
];

const LeadPreview = () => {
  return (
    <section className="container mx-auto max-w-5xl px-4 mt-20 mb-4" id="services">
      {/* Pain points */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="text-center mb-12"
      >
        <h2 className="text-3xl font-bold mb-3">Your clients are losing money every day</h2>
        <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
          Find local businesses suffering from these exact problems — and be the one who solves them.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {painPoints.map(({ icon: Icon, text }) => (
            <div
              key={text}
              className="flex items-center gap-2 rounded-full border bg-destructive/5 border-destructive/20 px-4 py-2 text-sm text-muted-foreground"
            >
              <Icon className="h-4 w-4 text-destructive shrink-0" />
              {text}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Services grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {services.map(({ icon: Icon, title, description, color, bg, beam }, i) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.35 + i * 0.1 }}
          >
            <Card className="relative h-full overflow-hidden border hover:shadow-md transition-shadow">
              <BorderBeam size={180} duration={10 + i * 2} colorFrom={beam.colorFrom} colorTo={beam.colorTo} delay={i * 2} />
              <CardHeader className="pb-3">
                <div className={`h-10 w-10 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <CardTitle className="text-lg">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default LeadPreview;
