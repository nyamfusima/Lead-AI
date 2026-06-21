import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BorderBeam } from "@/components/ui/border-beam";
import { Check, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface PricingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const plans = [
  {
    name: "Starter",
    price: "R299",
    description: "Perfect for solo consultants getting started",
    features: [
      "50 leads per month",
      "Industry + city search",
      "CSV export",
      "Opportunity scoring",
      "Email support",
    ],
  },
  {
    name: "Pro",
    price: "R799",
    description: "For agencies actively closing automation deals",
    popular: true,
    features: [
      "500 leads per month",
      "Advanced filters & sorting",
      "CSV & Excel export",
      "Priority support",
      "AI receptionist pitch deck",
      "FAQ bot template library",
      "Lead scoring & tagging",
    ],
  },
  {
    name: "Agency",
    price: "R1,499",
    description: "Scale your automation agency without limits",
    features: [
      "Unlimited leads",
      "All Pro features",
      "API access",
      "White-label reports",
      "Custom outreach templates",
      "Dedicated account manager",
      "Team seats (up to 5)",
    ],
  },
];

const PricingModal = ({ open, onOpenChange }: PricingModalProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader className="text-center pb-2">
          <div className="flex justify-center mb-2">
            <Badge variant="outline" className="gap-1.5 px-3 py-1 text-xs">
              <Sparkles className="h-3 w-3 text-primary" />
              Simple pricing, no surprises
            </Badge>
          </div>
          <DialogTitle className="text-3xl font-bold">Choose your plan</DialogTitle>
          <DialogDescription className="text-base">
            Start finding automation clients today. Cancel anytime.
          </DialogDescription>
        </DialogHeader>

        <div className="grid md:grid-cols-3 gap-5 mt-4" id="pricing">
          {plans.map((plan, i) => (
            <Card
              key={plan.name}
              className={`relative p-6 flex flex-col overflow-hidden transition-shadow hover:shadow-md ${
                plan.popular ? "border-primary shadow-sm ring-1 ring-primary/30" : ""
              }`}
            >
              {plan.popular && (
                <>
                  <BorderBeam size={200} duration={10} colorFrom="#0080ff" colorTo="#66b3ff" />
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                    <Badge className="px-3 py-1 text-xs font-semibold shadow-sm">
                      Most Popular
                    </Badge>
                  </div>
                </>
              )}

              <div className="mb-5">
                <h3 className="text-lg font-bold mb-1">{plan.name}</h3>
                <p className="text-xs text-muted-foreground mb-4 leading-snug">{plan.description}</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">/ mo</span>
                </div>
              </div>

              <ul className="space-y-2.5 mb-6 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                className="w-full"
                variant={plan.popular ? "default" : "outline"}
                size="sm"
              >
                Get started
              </Button>
            </Card>
          ))}
        </div>

        <p className="text-center text-xs text-muted-foreground mt-4">
          All plans include a 7-day free trial. No credit card required.
        </p>
      </DialogContent>
    </Dialog>
  );
};

export default PricingModal;
