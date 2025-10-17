import { Card } from "@/components/ui/card";
import { Building2, MapPin, Phone } from "lucide-react";
import { motion } from "framer-motion";

const LeadPreview = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.4 }}
      className="container mx-auto max-w-4xl px-4 mt-12"
    >
      <h2 className="text-2xl font-bold mb-6 text-center">Example Lead Preview</h2>
      <Card className="p-6 border-primary/20 bg-primary/5">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Building2 className="h-5 w-5 text-primary mt-1" />
            <div>
              <h3 className="font-semibold text-lg">Quick Fix Plumbing Services</h3>
              <p className="text-sm text-muted-foreground">Local plumbing business</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="h-5 w-5 text-primary" />
            <span className="text-sm">123 Main Street, King William's Town, 5600</span>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="h-5 w-5 text-primary" />
            <span className="text-sm">043 123 4567</span>
          </div>
          <div className="pt-2 border-t">
            <span className="text-sm font-medium text-destructive">❌ No website detected</span>
            <p className="text-xs text-muted-foreground mt-1">
              Perfect opportunity to offer web design services!
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};

export default LeadPreview;
