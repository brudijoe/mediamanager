import { AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

export function EntertainmentPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Entertainment</h1>
        <p className="text-muted-foreground">Discover entertainment content</p>
      </div>

      <Card className="rounded-lg border p-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Coming soon...</p>
        </div>
      </Card>
    </section>
  );
}
