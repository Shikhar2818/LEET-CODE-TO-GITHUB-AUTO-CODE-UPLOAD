import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/services/api/client";

const DIFFICULTY_COLORS = { Easy: "#22c55e", Medium: "#eab308", Hard: "#ef4444" };

export default function DashboardPage() {
  const { accessToken } = useAuth();

  const { data: analytics } = useQuery({
    queryKey: ["analytics"],
    queryFn: () => api.getAnalytics(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: repo } = useQuery({
    queryKey: ["active-repo"],
    queryFn: () => api.getActiveRepository(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: latestCommit } = useQuery({
    queryKey: ["latest-commit", repo?.id],
    queryFn: () => api.getLatestCommit(accessToken!, repo!.id),
    enabled: Boolean(accessToken && repo?.id),
  });

  const { data: contributions } = useQuery({
    queryKey: ["contributions"],
    queryFn: () => api.getContributions(accessToken!),
    enabled: Boolean(accessToken),
  });

  const difficultyData = analytics
    ? [
        { name: "Easy", value: analytics.easySolved },
        { name: "Medium", value: analytics.mediumSolved },
        { name: "Hard", value: analytics.hardSolved },
      ]
    : [];

  const languageData = analytics
    ? Object.entries(analytics.languagesUsed).map(([name, value]) => ({ name, value }))
    : [];

  const monthlyData = analytics
    ? Object.entries(analytics.monthlyProgress)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-6)
        .map(([month, count]) => ({ month, count }))
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Your LeetCode progress at a glance</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Solved", value: analytics?.totalSolved ?? 0 },
          { label: "Current Streak", value: analytics?.currentStreak ?? 0 },
          { label: "Longest Streak", value: analytics?.longestStreak ?? 0 },
          { label: "Weekly Streak", value: analytics?.weeklyStreak ?? 0 },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-4xl">{stat.value}</CardTitle>
              </CardHeader>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Difficulty Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={difficultyData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {difficultyData.map((entry) => (
                    <Cell key={entry.name} fill={DIFFICULTY_COLORS[entry.name as keyof typeof DIFFICULTY_COLORS]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Languages Used</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={languageData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly Progress</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="hsl(var(--primary))" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Repository</CardTitle>
          <CardDescription>Active GitHub repository for sync</CardDescription>
        </CardHeader>
        <CardContent>
          {repo ? (
            <div className="space-y-2">
              <p className="font-mono text-sm">
                {repo.owner}/{repo.name}
              </p>
              <Badge variant="secondary">Branch: {repo.defaultBranch}</Badge>
              <Badge variant="outline">{repo.repositoryLayout}</Badge>
              {latestCommit && (
                <p className="text-sm text-muted-foreground mt-2">
                  Latest commit:{" "}
                  <a href={latestCommit.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {latestCommit.sha.slice(0, 7)}
                  </a>{" "}
                  — {latestCommit.message}
                </p>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">No repository linked. Configure one in Settings.</p>
          )}
        </CardContent>
      </Card>

      {contributions && (
        <Card>
          <CardHeader>
            <CardTitle>GitHub Contributions</CardTitle>
            <CardDescription>{contributions.total} contributions in the last year</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1">
              {contributions.days.slice(-90).map((day) => (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.count}`}
                  className="w-3 h-3 rounded-sm"
                  style={{
                    backgroundColor:
                      day.count === 0
                        ? "hsl(var(--muted))"
                        : `rgba(34, 197, 94, ${Math.min(day.count / 10, 1)})`,
                  }}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
