import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { api, type AppSettings, type GitHubRepo, type Repository } from "@/services/api/client";

function repoKey(repo: { owner: string; name: string }): string {
  return `${repo.owner}/${repo.name}`;
}

export default function SettingsPage() {
  const { accessToken, user } = useAuth();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  const [newRepoName, setNewRepoName] = useState("");
  const [createNew, setCreateNew] = useState(false);
  const [repoSearch, setRepoSearch] = useState("");
  const [selectingRepoKey, setSelectingRepoKey] = useState<string | null>(null);

  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.getSettings(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: githubRepos, isLoading: reposLoading } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => api.listRepositories(accessToken!),
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
  });

  const { data: activeRepo } = useQuery({
    queryKey: ["active-repo"],
    queryFn: () => api.getActiveRepository(accessToken!),
    enabled: Boolean(accessToken),
  });

  const filteredRepos = useMemo(() => {
    const list = githubRepos?.repositories ?? [];
    const query = repoSearch.trim().toLowerCase();
    if (!query) return list;
    return list.filter((repo) => repoKey(repo).toLowerCase().includes(query));
  }, [githubRepos?.repositories, repoSearch]);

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
    onMutate: async (repo) => {
      const key = createNew ? `${user?.username ?? ""}/${newRepoName}` : repoKey(repo as GitHubRepo);
      setSelectingRepoKey(key);
      await queryClient.cancelQueries({ queryKey: ["active-repo"] });
      const previous = queryClient.getQueryData<Repository | null>(["active-repo"]);
      if (!createNew) {
        const selected = repo as GitHubRepo;
        queryClient.setQueryData<Repository | null>(["active-repo"], {
          id: previous?.id ?? "pending",
          owner: selected.owner,
          name: selected.name,
          defaultBranch: selected.defaultBranch ?? "main",
          repositoryLayout: settings?.repositoryLayout ?? "ProblemFolders",
          isPrivate: selected.isPrivate ?? false,
          isActive: true,
        } as Repository);
      }
      return { previous };
    },
    onError: (_err, _repo, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(["active-repo"], context.previous);
      }
    },
    onSuccess: (linked) => {
      queryClient.setQueryData(["active-repo"], linked);
      setNewRepoName("");
    },
    onSettled: () => {
      setSelectingRepoKey(null);
      queryClient.invalidateQueries({ queryKey: ["active-repo"] });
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
                {linkRepo.isPending ? "Creating..." : "Create"}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Input
                placeholder="Search repositories..."
                value={repoSearch}
                onChange={(e) => setRepoSearch(e.target.value)}
              />
              {reposLoading ? (
                <div className="flex justify-center py-6">
                  <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full" />
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {filteredRepos.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      No repositories match your search.
                    </p>
                  ) : (
                    filteredRepos.map((repo) => {
                      const key = repoKey(repo);
                      const isActive =
                        activeRepo?.owner === repo.owner && activeRepo?.name === repo.name;
                      const isSelecting = selectingRepoKey === key;

                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between p-2 border rounded-md gap-2"
                        >
                          <span className="font-mono text-sm truncate">{key}</span>
                          <Button
                            size="sm"
                            className="shrink-0 min-w-[88px]"
                            variant={isActive ? "default" : "outline"}
                            onClick={() => linkRepo.mutate(repo)}
                            disabled={isActive || isSelecting}
                          >
                            {isSelecting ? "Selecting..." : isActive ? "Active" : "Select"}
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
