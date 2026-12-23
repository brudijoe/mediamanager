// Loads the real styles, so the shape of the rows can be checked in the browser.
import "@/index.css";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { WeekRow, WeekTable, WeekTableCell } from "@/routes/coverage/week-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { roundedTableBodyClassName } from "./rounded-rows";
import { LinkRow, RowList } from "./row-list";
import { SystemFact, SystemFacts } from "./system-card";

/**
 * Which corners of the row are cut off: the outermost pixel of a round corner hits no row at all.
 * Any row, because an edge between two pixels may already hit the row next to it.
 */
function roundCorners(element: HTMLElement) {
    const box = element.getBoundingClientRect();
    function isRound(x: number, y: number) {
        return !document.elementFromPoint(x, y)?.closest("li, dl > div, tr");
    }
    return {
        top: isRound(box.left + 0.5, box.top + 0.5) && isRound(box.right - 0.5, box.top + 0.5),
        bottom: isRound(box.left + 0.5, box.bottom - 0.5) && isRound(box.right - 0.5, box.bottom - 0.5),
    };
}

const names = ["First", "Middle", "Last"];

function renderLinkRows(rows: string[]) {
    render(
        <MemoryRouter>
            <RowList label="Rows">
                {rows.map((name) => <LinkRow key={name} to="/" picture={null} title={name} meta={["info"]} />)}
            </RowList>
        </MemoryRouter>,
    );
    return screen.getAllByRole("link");
}

function renderFacts(rows: string[]) {
    render(<SystemFacts>{rows.map((name) => <SystemFact key={name} label={name}>value</SystemFact>)}</SystemFacts>);
    return rows.map((name) => screen.getByText(name).parentElement!);
}

function renderTable(rows: string[]) {
    render(
        <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead></TableRow></TableHeader>
            <TableBody className={roundedTableBodyClassName}>
                {rows.map((name) => <TableRow key={name}><TableCell>{name}</TableCell></TableRow>)}
            </TableBody>
        </Table>,
    );
    return screen.getAllByRole("row").slice(1);
}

describe.each([
    ["link rows", renderLinkRows],
    ["system facts", renderFacts],
])("Round corners of %s", (_name, renderRows) => {
    it("rounds the first row at the top and the last one at the bottom", () => {
        expect(renderRows(names).map(roundCorners)).toEqual([
            { top: true, bottom: false },
            { top: false, bottom: false },
            { top: false, bottom: true },
        ]);
    });

    it("rounds a single row at the top and the bottom", () => {
        expect(renderRows(["Only"]).map(roundCorners)).toEqual([{ top: true, bottom: true }]);
    });
});

describe("Round corners of table rows", () => {
    // Round corners at the top would leave a gap to the line below the header.
    it("rounds only the bottom of the last row below a header", () => {
        expect(renderTable(names).map(roundCorners)).toEqual([
            { top: false, bottom: false },
            { top: false, bottom: false },
            { top: false, bottom: true },
        ]);
    });

    // The phone hides the header, so there the row is at the top edge of the card.
    it.each([
        [432, { top: true, bottom: true }],
        [1920, { top: false, bottom: true }],
    ])("rounds a single week at %i px", async (width, corners) => {
        await page.viewport(width, 900);
        render(
            <WeekTable label="Weeks" columns={["App"]}>
                <WeekRow week="2026-W51" date="2026-12-20" commit="abc1234"><WeekTableCell>1</WeekTableCell></WeekRow>
            </WeekTable>,
        );
        const row = screen.getByText("Week 51").closest("tr")!;
        expect(roundCorners(row)).toEqual(corners);
    });
});
