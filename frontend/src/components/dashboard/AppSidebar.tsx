// Collapsible CRM sidebar. Adapted from the "dashboard-with-collapsible-sidebar"
// reference: icon rail when collapsed, labelled nav when expanded, blue active
// state, account block and a Hide/Expand toggle. Rewritten in TypeScript on the
// AutoReach design tokens and wired to real routes and data.
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronsLeft, ChevronsRight, ExternalLink, Gift, LogOut, Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Logo } from "@/components/brand/Logo";
import ReferralWidget from "@/components/ReferralWidget";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { NAV, initials, type DashboardView } from "@/components/dashboard/nav";

interface SidebarNavProps {
  active: DashboardView;
  onNavigate: (v: DashboardView) => void;
  counts: Partial<Record<DashboardView, number>>;
  collapsed: boolean;
  onUpgrade: () => void;
}

function NavButton({
  icon: Icon, label, active, collapsed, count, onClick,
}: { icon: React.ElementType; label: string; active: boolean; collapsed: boolean; count?: number; onClick: () => void }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "group relative flex h-10 w-full items-center rounded-lg text-sm font-medium outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-primary-soft text-primary"
          : "text-sidebar-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-primary"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      )}
      <span className="grid h-10 w-11 shrink-0 place-content-center">
        <Icon className={cn("h-[18px] w-[18px]", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
      </span>
      {!collapsed && <span className="flex-1 truncate text-left">{label}</span>}
      {!collapsed && count != null && count > 0 && (
        <span
          className={cn(
            "mr-2 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular",
            active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      )}
      {collapsed && count != null && count > 0 && (
        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-sidebar" />
      )}
    </button>
  );
  if (!collapsed) return btn;
  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>{btn}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
        {count ? ` · ${count}` : ""}
      </TooltipContent>
    </Tooltip>
  );
}

/** Nav body shared by the desktop rail and the mobile drawer. */
export function SidebarNav({ active, onNavigate, counts, collapsed, onUpgrade }: SidebarNavProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email?.split("@")[0];

  const RowLink = ({ to, icon: Icon, label, external }: { to: string; icon: React.ElementType; label: string; external?: boolean }) => {
    const el = (
      <Link
        to={to}
        className="group flex h-10 w-full items-center rounded-lg text-sm font-medium text-sidebar-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={collapsed ? label : undefined}
      >
        <span className="grid h-10 w-11 shrink-0 place-content-center">
          <Icon className="h-[18px] w-[18px] text-muted-foreground group-hover:text-foreground" />
        </span>
        {!collapsed && <span className="flex-1 truncate">{label}</span>}
        {!collapsed && external && <ExternalLink className="mr-3 h-3.5 w-3.5 text-muted-foreground" />}
      </Link>
    );
    return collapsed ? (
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>{el}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>{label}</TooltipContent>
      </Tooltip>
    ) : el;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3 scrollbar-thin" aria-label="Workspace">
        {!collapsed && <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">Workspace</p>}
        {NAV.map((item) => (
          <NavButton
            key={item.id}
            icon={item.icon}
            label={item.label}
            active={active === item.id}
            collapsed={collapsed}
            count={counts[item.id]}
            onClick={() => onNavigate(item.id)}
          />
        ))}

        <div className="my-3 border-t" />
        {!collapsed && <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">Account</p>}
        <RowLink to="/referrals" icon={Gift} label="Referrals" />
        {collapsed ? (
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <button type="button" onClick={onUpgrade} aria-label="Plans & billing" className="group flex h-10 w-full items-center rounded-lg text-sidebar-foreground hover:bg-muted">
                <span className="grid h-10 w-11 place-content-center"><Sparkles className="h-[18px] w-[18px] text-muted-foreground group-hover:text-foreground" /></span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>Plans & billing</TooltipContent>
          </Tooltip>
        ) : (
          <button type="button" onClick={onUpgrade} className="group flex h-10 w-full items-center rounded-lg text-sm font-medium text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground">
            <span className="grid h-10 w-11 place-content-center"><Sparkles className="h-[18px] w-[18px] text-muted-foreground group-hover:text-foreground" /></span>
            <span>Plans & billing</span>
          </button>
        )}
        <RowLink to="/" icon={ExternalLink} label="Back to website" />
      </nav>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-2.5 pb-2">
            <ReferralWidget />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Account */}
      <div className={cn("border-t p-2.5", collapsed && "flex flex-col items-center gap-1")}>
        <div className={cn("flex items-center gap-2.5 rounded-lg p-1.5", !collapsed && "pr-1")}>
          <span
            className="grid h-8 w-8 shrink-0 place-content-center rounded-full bg-gradient-to-br from-primary to-brand-indigo text-[11px] font-semibold text-white"
            title={user?.email ?? undefined}
            aria-hidden="true"
          >
            {initials(name)}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium capitalize">{name ?? "Account"}</p>
              <p className="truncate text-xs text-muted-foreground" title={user?.email ?? undefined}>{user?.email}</p>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={async () => { await signOut(); navigate("/"); }}
              className="grid h-8 w-8 place-content-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={async () => { await signOut(); navigate("/"); }}
                className="grid h-9 w-9 place-content-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>Sign out</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** Desktop rail (≥ lg). */
export function AppSidebar(props: Omit<SidebarNavProps, "collapsed"> & { collapsed: boolean; onToggle: () => void }) {
  const { collapsed, onToggle } = props;
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 72 : 256 }}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
      className="sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r bg-sidebar lg:flex"
      aria-label="Sidebar"
    >
      <div className={cn("flex h-16 shrink-0 items-center border-b", collapsed ? "justify-center px-2" : "justify-between px-4")}>
        <Link to="/dashboard" aria-label="AutoReach dashboard" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {collapsed ? <Logo variant="mark" height={22} /> : <Logo height={24} />}
        </Link>
      </div>
      <div className="min-h-0 flex-1">
        <SidebarNav {...props} />
      </div>
      <button
        type="button"
        onClick={onToggle}
        className="flex h-11 shrink-0 items-center gap-2 border-t px-[22px] text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
      >
        {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        {!collapsed && <span>Collapse</span>}
        {!collapsed && <kbd className="ml-auto rounded border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">[</kbd>}
      </button>
    </motion.aside>
  );
}
