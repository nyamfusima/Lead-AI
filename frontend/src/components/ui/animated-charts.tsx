// Lightweight animated chart primitives for the AutoReach dashboard.
// Interaction model adapted from the "glassy dashboard" reference (hover/focus
// readouts, drawn rings, growing bars, revealed lines) and re-implemented with
// framer-motion so no extra animation dependency is needed. All animations
// collapse to instant when the user prefers reduced motion.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ── Animated number ─────────────────────────────────────────────────────── */

export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString(),
  duration = 0.9,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const from = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced || !inView) {
      el.textContent = format(reduced ? value : from.current);
      if (reduced) from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: EASE,
      onUpdate: (v) => (el.textContent = format(v)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, inView, reduced, duration, format]);

  return (
    <span className={cn("tabular", className)}>
      <span ref={ref} aria-hidden="true">
        {format(reduced ? value : 0)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/* ── Donut ring ──────────────────────────────────────────────────────────── */

export interface Segment {
  label: string;
  value: number;
  color: string; // any CSS colour, e.g. "hsl(var(--chart-1))"
}

export function DonutChart({
  segments,
  size = 168,
  thickness = 16,
  centerLabel,
  centerValue,
  className,
}: {
  segments: Segment[];
  size?: number;
  thickness?: number;
  centerLabel: string;
  centerValue?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = 50 - thickness / 2 / (size / 100);
  const C = 2 * Math.PI * r;
  const gap = total > 0 && segments.filter((s) => s.value > 0).length > 1 ? 1.2 : 0;
  let offset = 0;

  const shown = active === null ? null : segments[active];

  return (
    <div className={cn("flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={`${centerLabel}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
          <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={thickness / (size / 100)} />
          {total > 0 &&
            segments.map((s, i) => {
              const frac = s.value / total;
              const len = Math.max(0, frac * C - (frac > 0 ? gap : 0));
              const dashOffset = -offset;
              offset += frac * C;
              if (s.value <= 0) return null;
              return (
                <motion.circle
                  key={s.label}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness / (size / 100)}
                  strokeLinecap="butt"
                  strokeDashoffset={dashOffset}
                  initial={reduced ? false : { strokeDasharray: `0 ${C}` }}
                  whileInView={{ strokeDasharray: `${len} ${C}` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease: EASE }}
                  style={{ opacity: active === null || active === i ? 1 : 0.28, transition: "opacity .2s ease" }}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tracking-tight tabular">
            {shown ? shown.value.toLocaleString() : (centerValue ?? <AnimatedNumber value={total} />)}
          </span>
          <span className="mt-0.5 text-xs text-muted-foreground">{shown ? shown.label : centerLabel}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-1">
        {segments.map((s, i) => {
          const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
          return (
            <li key={s.label}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${s.label}: ${s.value} (${pct}%)`}
                className={cn(
                  "grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                  active === i ? "bg-muted" : "hover:bg-muted/60",
                )}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                <span className="truncate text-muted-foreground">{s.label}</span>
                <span className="font-medium tabular">{s.value.toLocaleString()}</span>
                <span />
                <Meter value={pct} color={s.color} className="col-span-2 h-1" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Meter / progress ────────────────────────────────────────────────────── */

export function Meter({ value, max = 100, color = "hsl(var(--primary))", className, label }: {
  value: number;
  max?: number;
  color?: string;
  className?: string;
  label?: string;
}) {
  const reduced = useReducedMotion();
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
      role={label ? "meter" : undefined}
      aria-label={label}
      aria-valuenow={label ? value : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? max : undefined}
    >
      <motion.div
        className="h-full origin-left rounded-full"
        style={{ background: color, width: `${pct}%` }}
        initial={reduced ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
      />
    </div>
  );
}

/* ── Bar chart (optionally stacked) ──────────────────────────────────────── */

export interface BarDatum {
  label: string;
  values: number[]; // one per series, bottom → top
}

export function BarChart({
  data,
  series,
  height = 200,
  format = (n) => n.toLocaleString(),
  className,
  ariaLabel,
}: {
  data: BarDatum[];
  series: { label: string; color: string }[];
  height?: number;
  format?: (n: number) => string;
  className?: string;
  ariaLabel: string;
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const totals = data.map((d) => d.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals) * 1.12;
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const sel = active === null ? null : data[active];
  const labelEvery = Math.max(1, Math.ceil(data.length / 10));

  return (
    <figure className={cn("w-full", className)} aria-label={ariaLabel}>
      <div className="mb-2 flex min-h-5 items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        {sel && (
          <span className="font-medium tabular">
            {sel.label} · {format(sel.values.reduce((a, b) => a + b, 0))}
          </span>
        )}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <div className="flex flex-col justify-between text-[10px] text-muted-foreground tabular" style={{ height }} aria-hidden="true">
          {[...ticks].reverse().map((t) => (
            <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">{format(t)}</span>
          ))}
        </div>
        <div className="relative min-w-0" style={{ height }} onMouseLeave={() => setActive(null)}>
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-border" />
            ))}
          </div>
          <div className="relative flex h-full items-end gap-1 sm:gap-2">
            {data.map((d, i) => {
              const total = totals[i];
              return (
                <button
                  key={d.label + i}
                  type="button"
                  className={cn(
                    "group flex h-full w-0 min-w-0 flex-1 items-end justify-center rounded-md transition-colors",
                    active === i && "bg-primary/[0.04]",
                  )}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${d.label}: ${series.map((s, k) => `${format(d.values[k] ?? 0)} ${s.label}`).join(", ")}`}
                >
                  <motion.span
                    className="flex w-[62%] max-w-10 flex-col-reverse overflow-hidden rounded-t-md"
                    style={{ height: `${(total / top) * 100}%`, originY: 1 }}
                    initial={reduced ? false : { scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: 0.08 + i * 0.04, ease: EASE }}
                  >
                    {d.values.map((v, k) => (
                      <i
                        key={k}
                        className="block transition-opacity"
                        style={{ flexGrow: v, flexBasis: 0, background: series[k]?.color, minHeight: v > 0 ? 2 : 0, opacity: active === null || active === i ? 1 : 0.55 }}
                      />
                    ))}
                  </motion.span>
                </button>
              );
            })}
          </div>
        </div>
        <span />
        <div className="flex gap-1 text-[10px] text-muted-foreground sm:gap-2" aria-hidden="true">
          {data.map((d, i) => (
            <span key={d.label + i} className={cn("min-w-0 flex-1 overflow-visible whitespace-nowrap text-center", i % labelEvery !== 0 && "invisible", data.length > 8 && i % (labelEvery * 2) !== 0 && "max-sm:invisible")}>
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

/* ── Area / line trend ───────────────────────────────────────────────────── */

type Pt = [number, number];
function smooth(points: Pt[]) {
  return points.reduce((path, [x, y], i) => {
    if (i === 0) return `M ${x} ${y}`;
    const [px, py] = points[i - 1];
    const mx = (x + px) / 2;
    return `${path} C ${mx} ${py}, ${mx} ${y}, ${x} ${y}`;
  }, "");
}

export function AreaChart({
  labels,
  series,
  height = 220,
  format = (n) => n.toLocaleString(),
  className,
  ariaLabel,
}: {
  labels: string[];
  series: { label: string; values: number[]; color: string; fill?: boolean }[];
  height?: number;
  format?: (n: number) => string;
  className?: string;
  ariaLabel: string;
}) {
  const reduced = useReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const max = Math.max(1, ...series.flatMap((s) => s.values)) * 1.15;
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const n = Math.max(1, labels.length - 1);
  const pts = useMemo(
    () => series.map((s) => s.values.map((v, i) => [(i * W) / n, H - (v / top) * H] as Pt)),
    [series, n, H, top],
  );

  return (
    <figure className={cn("w-full", className)} aria-label={ariaLabel}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <div className="flex flex-col justify-between text-[10px] text-muted-foreground tabular" style={{ height }} aria-hidden="true">
          {[...ticks].reverse().map((t) => (
            <span key={t} className="leading-none">{format(t)}</span>
          ))}
        </div>
        <div className="relative min-w-0" style={{ height }} onMouseLeave={() => setActive(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              {series.map((s, k) => (
                <linearGradient key={k} id={`${id}-f${k}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity="0.22" />
                  <stop offset="1" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
              <clipPath id={`${id}-clip`}>
                <motion.rect
                  x="0"
                  y="-10"
                  height={H + 20}
                  initial={reduced ? false : { width: 0 }}
                  whileInView={{ width: W + 10 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.1, ease: EASE, delay: 0.1 }}
                  width={W + 10}
                />
              </clipPath>
            </defs>
            {ticks.map((t) => (
              <line key={t} x1="0" x2={W} y1={H - (t / top) * H} y2={H - (t / top) * H} stroke="hsl(var(--border))" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            ))}
            <g clipPath={`url(#${id}-clip)`}>
              {series.map((s, k) => {
                const d = smooth(pts[k]);
                return (
                  <g key={s.label}>
                    {s.fill !== false && <path d={`${d} L ${W} ${H} L 0 ${H} Z`} fill={`url(#${id}-f${k})`} />}
                    <path d={d} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </g>
                );
              })}
            </g>
            {active !== null && (
              <line x1={(active * W) / n} x2={(active * W) / n} y1="0" y2={H} stroke="hsl(var(--muted-foreground))" strokeOpacity=".5" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {/* Dots rendered as HTML so they stay round with preserveAspectRatio="none" */}
          {active !== null &&
            series.map((s, k) => (
              <span
                key={s.label}
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-sm"
                style={{ left: `${(active / n) * 100}%`, top: `${(pts[k][active][1] / H) * 100}%`, background: s.color }}
              />
            ))}
          <div className="absolute inset-0 flex">
            {labels.map((l, i) => (
              <button
                key={l + i}
                type="button"
                className="h-full min-w-0 flex-1 focus-visible:bg-primary/[0.04]"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${l}: ${series.map((s) => `${s.label} ${format(s.values[i] ?? 0)}`).join(", ")}`}
              />
            ))}
          </div>
          {active !== null && (
            <div
              className="pointer-events-none absolute top-1 z-10 min-w-36 -translate-x-1/2 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
              style={{ left: `clamp(72px, ${(active / n) * 100}%, calc(100% - 72px))` }}
            >
              <p className="mb-1 font-medium">{labels[active]}</p>
              {series.map((s) => (
                <p key={s.label} className="flex items-center justify-between gap-4 text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <b className="font-semibold text-foreground tabular">{format(s.values[active] ?? 0)}</b>
                </p>
              ))}
            </div>
          )}
        </div>
        <span />
        <div className="flex justify-between text-[10px] text-muted-foreground" aria-hidden="true">
          {labels.map((l, i) => (
            <span key={l + i} className={cn("truncate", labels.length > 8 && i % 2 === 1 && "hidden sm:inline")}>
              {l}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

/** Round axis ticks: 0 .. ≥max in 4 steps of a "nice" size. */
function niceTicks(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const s = Math.max(1, Math.ceil(step));
  return [0, s, s * 2, s * 3, s * 4];
}
