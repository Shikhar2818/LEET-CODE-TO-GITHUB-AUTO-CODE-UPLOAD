import { useQuery } from "@tanstack/react-query";
import { Activity, Flame, GitBranch, RefreshCw, Target, TrendingUp, Zap } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { api, ApiError } from "@/services/api/client";

const DIFFICULTY_COLORS = { Easy: "#22c55e", Medium: "#eab308", Hard: "#ef4444" };

function formatMonthLabel(key: string): string {
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: typeof Activity;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardDescription>{label}</CardDescription>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <CardTitle className="text-4xl tabular-nums">{value}</CardTitle>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
}

export default function DashboardPage() {
  const { accessToken } = useAuth();

  const {
    data: analytics,
    isLoading: analyticsLoading,
    isError: analyticsError,
    error: analyticsErr,
    refetch: refetchAnalytics,
    isFetching: analyticsFetching,
  } = useQuery({
    queryKey: ["analytics"],
    queryFn: () => api.getAnalytics(accessToken!),
    enabled: Boolean(accessToken),
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });

  const { data: history } = useQuery({
    queryKey: ["sync-history", "dashboard"],
    queryFn: () => api.getSyncHistory(accessToken!, { limit: 5 }),
    enabled: Boolean(accessToken),
    refetchOnWindowFocus: true,
  });

  const { data: repo, isLoading: repoLoading } = useQuery({
    queryKey: ["active-repo"],
    queryFn: () => api.getActiveRepository(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: latestCommit } = useQuery({
    queryKey: ["latest-commit", repo?.id],
    queryFn: () => api.getLatestCommit(accessToken!, repo!.id),
    enabled: Boolean(accessToken && repo?.id),
  });

  const { data: health } = useQuery({
    queryKey: ["health"],
    queryFn: () => api.getHealth(),
    staleTime: 60_000,
  });

  const difficultyData = analytics
    ? [
        { name: "Easy", value: analytics.easySolved },
        { name: "Medium", value: analytics.mediumSolved },
        { name: "Hard", value: analytics.hardSolved },
      ].filter((item) => item.value > 0)
    : [];

  const languageData = analytics
    ? Object.entries(analytics.languagesUsed)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8)
    : [];

  const monthlyData = analytics
    ? Object.entries(analytics.monthlyProgress)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-6)
        .map(([month, count]) => ({ month: formatMonthLabel(month), count }))
    : [];

  const completedSyncs =
    history?.items.filter((item) => item.status === "Completed").length ?? 0;

  if (analyticsLoading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Your LeetCode progress synced to GitHub</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={health?.status === "ok" ? "default" : "destructive"}>
            API {health?.status === "ok" ? "connected" : "offline"}
          </Badge>
          {analytics?.lastUpdated ? (
            <Badge variant="outline">
              Updated {new Date(analytics.lastUpdated).toLocaleString()}
            </Badge>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchAnalytics()}
            disabled={analyticsFetching}
          >
            <RefreshCw className={`h-4 w-4 ${analyticsFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {analyticsError ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="py-4 flex items-center justify-between gap-4">
            <p className="text-sm text-destructive">
              {(analyticsErr as ApiError)?.message ?? "Failed to load analytics"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetchAnalytics()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Solved"
          value={analytics?.totalSolved ?? 0}
          hint={`${completedSyncs} recent successful syncs shown`}
          icon={Target}
        />
        <StatCard
          label="Current Streak"
          value={`${analytics?.currentStreak ?? 0} days`}
          icon={Flame}
        />
        <StatCard
          label="Longest Streak"
          value={`${analytics?.longestStreak ?? 0} days`}
          icon={TrendingUp}
        />
        <StatCard
          label="This Week"
          value={analytics?.weeklyStreak ?? 0}
          hint="Problems synced this week"
          icon={Activity}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Runtime</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics?.averageRuntime ? `${analytics.averageRuntime.toFixed(1)} ms` : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Memory</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics?.averageMemory ? `${analytics.averageMemory.toFixed(1)} MB` : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Top Language</CardDescription>
            <CardTitle className="text-2xl">
              {languageData[0]?.name ?? "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Difficulty Breakdown</CardTitle>
            <CardDescription>
              Easy {analytics?.easySolved ?? 0} · Medium {analytics?.mediumSolved ?? 0} · Hard{" "}
              {analytics?.hardSolved ?? 0}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {difficultyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={difficultyData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {difficultyData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={DIFFICULTY_COLORS[entry.name as keyof typeof DIFFICULTY_COLORS]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                No solved problems yet — sync your first submission from LeetCode.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Languages Used</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {languageData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={languageData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                Language stats appear after your first sync.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly Progress</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
              Monthly progress will show up as you sync more problems.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5" />
              Repository
            </CardTitle>
            <CardDescription>Active GitHub repository for sync</CardDescription>
          </CardHeader>
          <CardContent>
            {repoLoading ? (
              <p className="text-sm text-muted-foreground">Loading repository...</p>
            ) : repo ? (
              <div className="space-y-3">
                <p className="font-mono text-sm">{repo.owner}/{repo.name}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">Branch: {repo.defaultBranch}</Badge>
                  <Badge variant="outline">{repo.repositoryLayout}</Badge>
                </div>
                {latestCommit ? (
                  <p className="text-sm text-muted-foreground">
                    Latest commit:{" "}
                    <a
                      href={latestCommit.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {latestCommit.sha.slice(0, 7)}
                    </a>{" "}
                    — {latestCommit.message}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-muted-foreground">No repository linked. Configure one in Settings.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              Recent Syncs
            </CardTitle>
            <CardDescription>Latest activity from the extension</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {history?.items.length ? (
              history.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-md border p-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      #{item.problemNumber} {item.problemTitle}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.difficulty} · {item.language}
                    </p>
                  </div>
                  <Badge variant={item.status === "Completed" ? "default" : "destructive"}>
                    {item.resultType ?? item.status}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No sync history yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
