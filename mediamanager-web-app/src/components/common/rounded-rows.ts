// The hover background of the first and last row follows the round corners of the card around the
// list; a single row in a list is round on all sides. 6px (`sm`): the card's 14px corner minus its 8px padding.

/** For a row with a hover background in a `ul` or `dl`. */
export const roundedRowClassName = "first:rounded-t-sm last:rounded-b-sm";

/**
 * For a `TableBody` below a header row. Only round at the bottom: round corners at the top would
 * leave a gap to the straight line below the header. Browsers ignore round corners on a table row,
 * so the rows are cut to shape together.
 */
export const roundedTableBodyClassName = "[clip-path:inset(0_round_0_0_var(--radius-sm)_var(--radius-sm))]";

/** For a `TableBody` whose header row is hidden on phones, where the first row is at the card's top edge. */
export const roundedStackedTableBodyClassName =
    "[clip-path:inset(0_round_var(--radius-sm))] sm:[clip-path:inset(0_round_0_0_var(--radius-sm)_var(--radius-sm))]";
