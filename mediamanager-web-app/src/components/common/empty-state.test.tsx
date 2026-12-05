import { render, screen } from "@testing-library/react";
import { Video } from "lucide-react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
    it("shows the title, description, icon, and actions", () => {
        const { container } = render(
            <EmptyState icon={Video} title="No videos yet" description="Add a link to get started.">
                <button type="button">Add link</button>
            </EmptyState>,
        );

        expect(screen.getByText("No videos yet")).toBeInTheDocument();
        expect(screen.getByText("Add a link to get started.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add link" })).toBeInTheDocument();
        expect(container.querySelector("[data-slot='empty-icon'] svg")).not.toBeNull();
    });

    it("renders only the title when nothing else is given", () => {
        const { container } = render(<EmptyState title="Nothing here" />);

        expect(screen.getByText("Nothing here")).toBeInTheDocument();
        expect(container.querySelector("[data-slot='empty-icon']")).toBeNull();
        expect(container.querySelector("[data-slot='empty-description']")).toBeNull();
        expect(container.querySelector("[data-slot='empty-content']")).toBeNull();
    });
});
