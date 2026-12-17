import { ReactNode, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Search,
  Users,
  TrendingUp,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  Bell,
  HelpCircle,
  ChevronDown,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
  { id: "discover", label: "Discover Leads", icon: Search, href: "/dashboard?tab=discover" },
  { id: "prospects", label: "My Prospects", icon: Users, href: "/dashboard?tab=prospects" },
  { id: "analytics", label: "Analytics", icon: TrendingUp, href: "/dashboard?tab=analytics" },
];

const SECONDARY_ITEMS = [
  { id: "settings", label: "Settings", icon: Settings, href: "/dashboard?tab=settings" },
  { id: "help", label: "Help & Support", icon: HelpCircle, href: "/dashboard?tab=help" },
];

interface DashboardLayoutProps {
  children: ReactNode;
  currentTab?: string;
}

const DashboardLayout = ({ children, currentTab = "overview" }: DashboardLayoutProps) => {
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="flex items-center justify-between px-6 py-4">
          {/* Left: Logo + Sidebar Toggle */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 text-foreground md:hidden hover:bg-background rounded-lg transition-colors"
            >
              {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
            <Link to="/dashboard" className="flex items-center gap-2 font-bold text-foreground">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-400">
                <ArrowUpRight className="h-5 w-5 text-white" />
              </div>
              <span className="hidden text-lg sm:inline">AutoReach</span>
            </Link>
          </div>

          {/* Right: Notifications + Profile */}
          <div className="flex items-center gap-4">
            <button className="relative p-2 text-foreground/70 hover:text-foreground hover:bg-background rounded-lg transition-colors">
              <Bell className="h-5 w-5" />
              <div className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500" />
            </button>

            {/* User Menu */}
            <div className="flex items-center gap-3 pl-4 border-l border-border/40">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-foreground">{user?.user_metadata?.full_name || user?.email}</p>
                <p className="text-xs text-foreground/60">Pro Plan</p>
              </div>
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white text-sm font-semibold">
                {(user?.user_metadata?.full_name || user?.email)?.[0]?.toUpperCase() || "U"}
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 text-foreground/70 hover:text-foreground hover:bg-background rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <motion.aside
          initial={{ x: -256 }}
          animate={{ x: sidebarOpen ? 0 : -256 }}
          transition={{ duration: 0.3 }}
          className="fixed left-0 top-16 h-[calc(100vh-4rem)] w-64 border-r border-border/40 bg-background/95 backdrop-blur-xl md:static md:translate-x-0 md:animate-none z-30 overflow-y-auto"
        >
          <nav className="space-y-2 p-4">
            <h3 className="mb-4 px-2 text-xs font-semibold text-foreground/60 uppercase tracking-wider">
              Workspace
            </h3>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100"
                      : "text-foreground/70 hover:text-foreground hover:bg-background"
                  )}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="my-4 border-t border-border/40" />

            <h3 className="mb-4 px-2 text-xs font-semibold text-foreground/60 uppercase tracking-wider">
              Account
            </h3>

            {SECONDARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100"
                      : "text-foreground/70 hover:text-foreground hover:bg-background"
                  )}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer: Upgrade CTA */}
          <div className="absolute bottom-0 left-0 right-0 border-t border-border/40 bg-background/95 p-4">
            <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold">
              Upgrade to Pro
            </Button>
            <p className="mt-2 text-xs text-center text-foreground/60">
              Unlock 500+ searches/month
            </p>
          </div>
        </motion.aside>

        {/* Overlay when sidebar is open */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/50 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="mx-auto max-w-7xl px-6 py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
