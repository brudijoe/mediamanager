import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** A row of one line is 20px high, with 8px (gap-y-2) to the next one. */
const ROW_HEIGHT = 20;
const ROW_GAP = 8;

/** As if every value had one line, e.g. 9 rows beside a thumbnail: [6, 3]. */
function splitEvenly(rowCount: number, pictureHeight: number): number[] {
    const rowsBesidePicture = Math.floor((pictureHeight + ROW_GAP) / (ROW_HEIGHT + ROW_GAP));
    const rowsPerColumn: number[] = [];
    for (let rest = rowCount; rest > 0; rest -= rowsBesidePicture) {
        rowsPerColumn.push(Math.min(rest, rowsBesidePicture));
    }
    return rowsPerColumn;
}

/** The first column that ends below the picture and can pass a row on, or -1. The last one keeps what is left. */
function findTooHighColumn(columns: Element[], rowsPerColumn: number[], pictureHeight: number): number {
    return columns.slice(0, -1).findIndex((column, index) => {
        // The column itself is stretched to the highest one, so its last value tells where it ends.
        const lastValue = column.lastElementChild;
        if (!lastValue || rowsPerColumn[index] <= 1) {
            return false;
        }
        const height = lastValue.getBoundingClientRect().bottom - column.getBoundingClientRect().top;
        // Half a pixel of tolerance for a zoomed page.
        return height > pictureHeight + 0.5;
    });
}

type Layout = {
    rows: ReactNode;
    rowsPerColumn: number[];
    /** The split before the last move and the list's height with it, to take back a move that made the list higher. */
    before?: { rowsPerColumn: number[]; height: number };
    /** Measured, nothing left to move. */
    isFinal?: boolean;
};

/**
 * How many rows go into each column beside a picture. How high a row is depends on whether its value
 * wraps, which only the browser knows: so the columns are measured, and a column that ends below the
 * picture passes its last row on, until it fits. A move that makes the whole list higher is taken back
 * (a long title in a narrower next column). This happens before the browser paints.
 * The list's children must be the columns.
 */
export function useRowsPerColumn(rows: ReactNode, rowCount: number, pictureHeight: number) {
    const listRef = useRef<HTMLDListElement>(null);
    const [layout, setLayout] = useState<Layout>({ rows, rowsPerColumn: splitEvenly(rowCount, pictureHeight) });

    // Other values may wrap differently, so start again.
    let rowsPerColumn = layout.rowsPerColumn;
    if (layout.rows !== rows) {
        rowsPerColumn = splitEvenly(rowCount, pictureHeight);
        setLayout({ rows, rowsPerColumn });
    }

    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list || layout.isFinal || layout.rowsPerColumn.length < 2) {
            return;
        }
        const height = list.getBoundingClientRect().height;
        if (layout.before && height > layout.before.height) {
            setLayout({ rows: layout.rows, rowsPerColumn: layout.before.rowsPerColumn, isFinal: true });
            return;
        }
        const tooHigh = findTooHighColumn(Array.from(list.children), layout.rowsPerColumn, pictureHeight);
        if (tooHigh === -1) {
            return;
        }
        const next = [...layout.rowsPerColumn];
        next[tooHigh] -= 1;
        next[tooHigh + 1] += 1;
        setLayout({ rows: layout.rows, rowsPerColumn: next, before: { rowsPerColumn: layout.rowsPerColumn, height } });
    }, [layout, pictureHeight]);

    // In a wider or narrower list the values wrap differently, too.
    useEffect(() => {
        const list = listRef.current;
        if (!list) {
            return;
        }
        let measuredWidth = list.clientWidth;
        const observer = new ResizeObserver(() => {
            // Moving a row changes the height; only a new width needs a new start.
            if (list.clientWidth === measuredWidth) {
                return;
            }
            measuredWidth = list.clientWidth;
            setLayout((current) => ({ rows: current.rows, rowsPerColumn: splitEvenly(rowCount, pictureHeight) }));
        });
        observer.observe(list);
        return () => observer.disconnect();
    }, [rowCount, pictureHeight]);

    return { listRef, rowsPerColumn };
}
