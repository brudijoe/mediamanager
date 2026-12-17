import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CoveragePage } from "./coverage-page";

// The real history grows with every `npm run coverage`; the empty state needs an empty one.
vi.mock("./coverage-history", () => ({ coverageHistory: [] }));

describe("CoveragePage", () => {
    it("tells how to measure when there is no measurement yet", () => {
        render(<CoveragePage />);

        expect(screen.getByRole("heading", { level: 1, name: "Coverage" })).toBeInTheDocument();
        expect(screen.getByText("No coverage measured yet")).toBeInTheDocument();
        expect(screen.getByText("Run npm run coverage in the repository.")).toBeInTheDocument();
    });
});
