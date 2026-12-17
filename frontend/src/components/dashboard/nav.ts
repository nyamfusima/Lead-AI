import { useEffect, useState } from "react";
import { BarChart3, Columns3, LayoutDashboard, MessageCircle, Search, Users } from "lucide-react";

export type DashboardView = "overview" | "find" | "prospects" | "pipeline" | "outreach" | "analytics";

export const NAV: { id: DashboardView; label: string; icon: React.ElementType; description: string }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, description: "Your prospecting at a glance" },
  { id: "find", label: "Find Leads", icon: Search, description: "Discover businesses by industry and city" },
  { id: "prospects", label: "Prospects", icon: Users, description: "Saved businesses, notes and stages" },
  { id: "pipeline", label: "Pipeline", icon: Columns3, description: "Track deals from new to won" },
  { id: "outreach", label: "Outreach", icon: MessageCircle, description: "AI WhatsApp messages and call scripts" },
  { id: "analytics", label: "Analytics", icon: BarChart3, description: "Search, lead and outreach trends" },
];

const COLLAPSE_KEY = "autoreach_sidebar_collapsed";

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);
  return [collapsed, setCollapsed] as const;
}

export function initials(nameOrEmail?: string | null) {
  if (!nameOrEmail) return "AR";
  const base = nameOrEmail.includes("@") ? nameOrEmail.split("@")[0] : nameOrEmail;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "AR";
}
