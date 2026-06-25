import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/services/api/client";

export default function HistoryPage() {
  const { accessToken } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["sync-history"],
    queryFn: () => api.getSyncHistory(accessToken!, { limit: 50 }),
    enabled: Boolean(accessToken),
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Sync History</h1>
        <p className="text-muted-foreground">Recent synchronization attempts</p>
      </div>

      <div className="space-y-3">
        {data?.items.length === 0 && (
          <p className="text-muted-foreground text-center py-12">No sync history yet</p>
        )}
        {data?.items.map((item) => (
          <Card key={item.id}>
            <CardHeader className="py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  #{item.problemNumber} {item.problemTitle}
                </CardTitle>
                <div className="flex gap-2">
                  <Badge variant={item.status === "Completed" ? "default" : "destructive"}>
                    {item.status}
                  </Badge>
                  {item.resultType && <Badge variant="outline">{item.resultType}</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pb-4 pt-0">
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span>{item.difficulty}</span>
                <span>{item.language}</span>
                {item.runtime && <span>{item.runtime}</span>}
                {item.memory && <span>{item.memory}</span>}
                <span>{new Date(item.createdAt).toLocaleString()}</span>
              </div>
              {item.errorMessage && (
                <p className="text-sm text-destructive mt-2">{item.errorMessage}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
