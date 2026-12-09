import { Toolbar } from "@/components/layout/toolbar";
import { Construction } from "lucide-react";
import { AddButton } from "@/components/common/add-button";
import { EmptyState } from "@/components/common/empty-state";
import { useState } from "react";
import { DialogEntertainment } from "./components/dialog-entertainment";

export function EntertainmentPage() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Entertainment</h1>
      <Toolbar
        action={
          <DialogEntertainment
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            renderTrigger={(props) => <AddButton {...props} label="Add entertainment" />}
          />
        }
      />

      <EmptyState icon={Construction} title="Coming soon..." />
    </section>
  );
}
