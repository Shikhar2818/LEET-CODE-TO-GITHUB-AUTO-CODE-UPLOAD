import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { api, type AppSettings, type GitHubRepo } from "@/services/api/client";

export default function SettingsPage() {
  const { accessToken, user } = useAuth();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  const [newRepoName, setNewRepoName] = useState("");
  const [createNew, setCreateNew] = useState(false);

  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.getSettings(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: githubRepos } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => api.listRepositories(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: activeRepo } = useQuery({
    queryKey: ["active-repo"],
    queryFn: () => api.getActiveRepository(accessToken!),
    enabled: Boolean(accessToken),
  });

  const updateSettings = useMutation({
    mutationFn: (body: Partial<AppSettings>) => api.updateSettings(accessToken!, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });

  const linkRepo = useMutation({
    mutationFn: (repo: GitHubRepo | { name: string; owner: string }) => {
      const isNew = createNew;
      return api.linkRepository(accessToken!, {
        owner: isNew ? (repo as { owner: string }).owner : (repo as GitHubRepo).owner,
        name: isNew ? newRepoName : (repo as GitHubRepo).name,
        defaultBranch: (repo as GitHubRepo).defaultBranch ?? "main",
        repositoryLayout: settings?.repositoryLayout ?? "ProblemFolders",
        isPrivate: (repo as GitHubRepo).isPrivate ?? false,
        createNew: isNew,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["active-repo"] });
      setNewRepoName("");
    },
  });

  if (settingsLoading || !settings) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure your LeetSync preferences</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Theme</Label>
            <select
              className="border rounded-md px-3 py-2 text-sm bg-background"
              value={theme}
              onChange={(e) => {
                const value = e.target.value as "light" | "dark" | "system";
                setTheme(value);
                updateSettings.mutate({ theme: value });
              }}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sync Behavior</CardTitle>
          <CardDescription>Control how submissions are synchronized</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Sync Mode</Label>
              <p className="text-sm text-muted-foreground">
                Ask before commit or auto-commit accepted submissions
              </p>
            </div>
            <select
              className="border rounded-md px-3 py-2 text-sm bg-background"
              value={settings.syncMode}
              onChange={(e) => updateSettings.mutate({ syncMode: e.target.value })}
            >
              <option value="ASK_BEFORE_COMMIT">Ask Before Commit</option>
              <option value="AUTO_COMMIT">Auto Commit</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <Label>Notifications</Label>
            <Switch
              checked={settings.notificationsEnabled}
              onCheckedChange={(checked) => updateSettings.mutate({ notificationsEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label>Repository Layout</Label>
            <select
              className="border rounded-md px-3 py-2 text-sm bg-background"
              value={settings.repositoryLayout}
              onChange={(e) => updateSettings.mutate({ repositoryLayout: e.target.value })}
            >
              <option value="ProblemFolders">Problem Folders</option>
              <option value="EasyMediumHard">Easy / Medium / Hard</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Repository</CardTitle>
          <CardDescription>
            {activeRepo
              ? `Active: ${activeRepo.owner}/${activeRepo.name}`
              : "No repository linked"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Switch checked={createNew} onCheckedChange={setCreateNew} />
            <Label>Create new repository</Label>
          </div>
          {createNew ? (
            <div className="flex gap-2">
              <Input
                placeholder="repository-name"
                value={newRepoName}
                onChange={(e) => setNewRepoName(e.target.value)}
              />
              <Button
                onClick={() => linkRepo.mutate({ name: newRepoName, owner: user?.username ?? "" })}
                disabled={!newRepoName.trim() || linkRepo.isPending}
              >
                Create
              </Button>
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {githubRepos?.repositories.map((repo) => (
                <div
                  key={`${repo.owner}/${repo.name}`}
                  className="flex items-center justify-between p-2 border rounded-md"
                >
                  <span className="font-mono text-sm">
                    {repo.owner}/{repo.name}
                  </span>
                  <Button
                    size="sm"
                    variant={activeRepo?.name === repo.name ? "default" : "outline"}
                    onClick={() => linkRepo.mutate(repo)}
                    disabled={linkRepo.isPending}
                  >
                    {activeRepo?.name === repo.name ? "Active" : "Select"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
