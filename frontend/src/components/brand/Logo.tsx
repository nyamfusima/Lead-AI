import { cn } from "@/lib/utils";

/**
 * The AutoReach logo. Source of truth: src/assets/brand/autoreach-logo-master.png
 * (the "AutoReach Blue Gradient Logo"); web variants in public/brand are
 * generated from it by scripts/ui-audit/logo-assets.mjs.
 *
 * - variant "full": mark + wordmark (aspect ratio 1388:215 ≈ 6.46)
 * - variant "mark": the A-arrow mark alone (aspect ratio ≈ 1.6)
 * - tone "dark": wordmark "Auto" rendered light, for dark backgrounds
 *
 * Size it by height only; width follows the intrinsic ratio, so it never stretches.
 */
interface LogoProps {
  variant?: "full" | "mark";
  tone?: "light" | "dark";
  className?: string;
  /** Height in px. Defaults: full 28, mark 24. */
  height?: number;
}

const RATIO = { full: 1388 / 215, mark: 336 / 214 };

export function Logo({ variant = "full", tone = "light", className, height }: LogoProps) {
  const h = height ?? (variant === "full" ? 28 : 24);
  const src =
    variant === "mark"
      ? "/brand/autoreach-mark.png"
      : tone === "dark"
        ? "/brand/autoreach-logo-dark.png"
        : "/brand/autoreach-logo.png";
  return (
    <img
      src={src}
      alt="AutoReach"
      width={Math.round(h * RATIO[variant])}
      height={h}
      style={{ height: h, width: "auto" }}
      className={cn("block shrink-0 select-none object-contain", className)}
      draggable={false}
    />
  );
}

export default Logo;
