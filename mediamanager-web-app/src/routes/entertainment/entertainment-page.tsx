import { Button } from "@/components/ui/button";
import { Construction, Plus } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useState } from "react";
import { DialogEntertainment } from "./components/dialog-entertainment";

export function EntertainmentPage() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Entertainment</h1>
          <p className="text-muted-foreground">Discover entertainment content</p>
        </div>

        <DialogEntertainment 
          open={dialogOpen} 
          onOpenChange={setDialogOpen}
          renderTrigger={(props) => (
            <Button {...props} size="sm">
              <Plus aria-hidden="true" />
              Add entertainment
            </Button>
          )}
        />
      </div>

      <EmptyState icon={Construction} title="Coming soon..." />
    </section>
  );
}
