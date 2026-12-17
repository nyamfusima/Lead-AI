import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Users,
  TrendingUp,
  MessageSquare,
  CheckCircle2,
  ArrowUpRight,
  Search,
} from "lucide-react";

// Mock data
const mockProspects = [
  { id: 1, name: "ABC Plumbing Co.", status: "new", industry: "Plumbing", addedDays: 2 },
  { id: 2, name: "XYZ Restaurants", status: "contacted", industry: "Food & Beverage", addedDays: 5 },
  { id: 3, name: "Tech Solutions Ltd", status: "proposal", industry: "IT Services", addedDays: 10 },
  { id: 4, name: "Smart Real Estate", status: "new", industry: "Real Estate", addedDays: 1 },
  { id: 5, name: "Creative Design Agency", status: "interested", industry: "Design", addedDays: 7 },
];

const mockChartData = [
  { date: "Mon", discovered: 24, contacted: 8, proposals: 2 },
  { date: "Tue", discovered: 32, contacted: 11, proposals: 4 },
  { date: "Wed", discovered: 28, contacted: 14, proposals: 5 },
  { date: "Thu", discovered: 35, contacted: 18, proposals: 6 },
  { date: "Fri", discovered: 42, contacted: 22, proposals: 8 },
  { date: "Sat", discovered: 38, contacted: 25, proposals: 10 },
  { date: "Sun", discovered: 30, contacted: 28, proposals: 12 },
];

const mockPipelineData = [
  { name: "New", value: 24, color: "#3b82f6" },
  { name: "Contacted", value: 18, color: "#8b5cf6" },
  { name: "Proposal", value: 12, color: "#ec4899" },
  { name: "Won", value: 8, color: "#10b981" },
];

const statusColors = {
  new: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100",
  contacted: "bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-100",
  proposal: "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-100",
  interested: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  won: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100",
};

export function OverviewTab() {
  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Welcome back!</h1>
        <p className="mt-2 text-foreground/60">
          Here's your prospecting activity this week.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Total Prospects",
            value: "142",
            change: "+12",
            icon: Users,
            color: "text-blue-600",
          },
          {
            title: "New This Week",
            value: "28",
            change: "+8",
            icon: Search,
            color: "text-purple-600",
          },
          {
            title: "Contacted",
            value: "67",
            change: "+5",
            icon: MessageSquare,
            color: "text-pink-600",
          },
          {
            title: "Proposals Sent",
            value: "12",
            change: "+3",
            icon: CheckCircle2,
            color: "text-green-600",
          },
        ].map((metric, i) => {
          const Icon = metric.icon;
          return (
            <motion.div
              key={metric.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="border-border/40 hover:border-border/60 transition-colors">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground/60">{metric.title}</p>
                      <p className="text-3xl font-bold text-foreground">{metric.value}</p>
                      <div className="flex items-center gap-1">
                        <ArrowUpRight className={`h-4 w-4 ${metric.color}`} />
                        <span className="text-sm font-medium text-green-600 dark:text-green-400">
                          {metric.change}
                        </span>
                      </div>
                    </div>
                    <div className={`rounded-lg bg-background p-3 ${metric.color}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Activity Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="lg:col-span-2"
        >
          <Card className="border-border/40">
            <CardHeader>
              <CardTitle>Activity This Week</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={mockChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis stroke="var(--foreground)" strokeOpacity={0.5} />
                  <YAxis stroke="var(--foreground)" strokeOpacity={0.5} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="discovered"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={false}
                    name="Discovered"
                  />
                  <Line
                    type="monotone"
                    dataKey="contacted"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    dot={false}
                    name="Contacted"
                  />
                  <Line
                    type="monotone"
                    dataKey="proposals"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                    name="Proposals"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Pipeline Distribution */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Card className="border-border/40">
            <CardHeader>
              <CardTitle>Pipeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={mockPipelineData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {mockPipelineData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {mockPipelineData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-foreground/70">{item.name}</span>
                    </div>
                    <span className="font-semibold text-foreground">{item.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Recent Prospects */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <Card className="border-border/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Prospects</CardTitle>
            <Button variant="outline" size="sm">
              View all
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockProspects.map((prospect) => (
                <div
                  key={prospect.id}
                  className="flex items-center justify-between rounded-lg border border-border/40 bg-background/50 p-4 hover:bg-background/80 transition-colors"
                >
                  <div className="flex-1">
                    <h4 className="font-semibold text-foreground">{prospect.name}</h4>
                    <p className="text-sm text-foreground/60">{prospect.industry}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge className={statusColors[prospect.status as keyof typeof statusColors]}>
                      {prospect.status.charAt(0).toUpperCase() + prospect.status.slice(1)}
                    </Badge>
                    <span className="text-sm text-foreground/60">{prospect.addedDays}d ago</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        className="rounded-lg border border-blue-200/50 bg-blue-50/50 dark:border-blue-900/30 dark:bg-blue-950/20 p-6"
      >
        <h3 className="font-semibold text-blue-900 dark:text-blue-100">
          Ready to discover more prospects?
        </h3>
        <p className="mt-1 text-sm text-blue-800/80 dark:text-blue-200/80 mb-4">
          Use our search to find hundreds of new businesses in your target industries.
        </p>
        <Button className="bg-blue-600 hover:bg-blue-700 text-white">
          Search Leads
        </Button>
      </motion.div>
    </div>
  );
}

export function DiscoverTab() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Discover Leads</h1>
        <p className="mt-2 text-foreground/60">
          Search businesses by industry and location to find your next clients.
        </p>
      </div>
      {/* SearchForm will be rendered here */}
      <Card className="border-border/40 p-8">
        <p className="text-center text-foreground/60">Search form component goes here</p>
      </Card>
    </div>
  );
}

export function ProspectsTab() {
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const filteredProspects = useMemo(() => {
    if (filterStatus === "all") return mockProspects;
    return mockProspects.filter((p) => p.status === filterStatus);
  }, [filterStatus]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">My Prospects</h1>
        <p className="mt-2 text-foreground/60">
          Manage your saved prospects and track their pipeline status.
        </p>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {["all", "new", "contacted", "proposal", "won"].map((status) => (
          <Button
            key={status}
            variant={filterStatus === status ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterStatus(status)}
            className="whitespace-nowrap capitalize"
          >
            {status === "all" ? "All" : status}
          </Button>
        ))}
      </div>

      {/* Prospects List */}
      <div className="grid gap-4">
        {filteredProspects.map((prospect) => (
          <motion.div
            key={prospect.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-border/40 hover:border-border/60 transition-colors cursor-pointer hover:shadow-md">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-foreground">
                      {prospect.name}
                    </h3>
                    <p className="mt-1 text-sm text-foreground/60">
                      {prospect.industry} • Added {prospect.addedDays} days ago
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge className={statusColors[prospect.status as keyof typeof statusColors]}>
                      {prospect.status.charAt(0).toUpperCase() + prospect.status.slice(1)}
                    </Badge>
                    <Button variant="ghost" size="sm">
                      View →
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {filteredProspects.length === 0 && (
        <Card className="border-border/40 p-12">
          <p className="text-center text-foreground/60">
            No prospects in this status. Keep searching to build your pipeline!
          </p>
        </Card>
      )}
    </div>
  );
}

export function AnalyticsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Analytics</h1>
        <p className="mt-2 text-foreground/60">
          Track your prospecting performance and conversion metrics.
        </p>
      </div>

      {/* More analytics content */}
      <Card className="border-border/40 p-8">
        <p className="text-center text-foreground/60">Advanced analytics coming soon</p>
      </Card>
    </div>
  );
}
