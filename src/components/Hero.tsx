import { motion } from "framer-motion";

const Hero = () => {
  return (
    <section className="py-20 px-4 bg-gradient-to-b from-primary/5 to-background">
      <div className="container mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Find Businesses Without Websites
          </h1>
          <p className="text-xl text-muted-foreground mb-8">
            Find businesses without websites and turn them into clients — powered by Webwise AI.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
