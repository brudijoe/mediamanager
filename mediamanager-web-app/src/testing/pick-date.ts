import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

import { parseIsoDate } from "@/lib/format-date";

/** Opens the date picker with the given label and picks the date through the calendar. */
export async function pickDate(user: UserEvent, label: string, isoDate: string) {
    const date = parseIsoDate(isoDate);
    await user.click(screen.getByRole("button", { name: label }));
    await user.selectOptions(await screen.findByRole("combobox", { name: /year/i }), String(date.getFullYear()));
    await user.selectOptions(screen.getByRole("combobox", { name: /month/i }), String(date.getMonth()));
    // The day buttons are named like "Monday, December 1st, 2025".
    const month = date.toLocaleDateString("en-US", { month: "long" });
    const dayName = new RegExp(`${month} ${date.getDate()}(st|nd|rd|th)?, ${date.getFullYear()}`);
    // findBy: the calendar shows the days of the chosen month a moment after the selection,
    // which takes longer under load (e.g. the whole suite with coverage).
    await user.click(await screen.findByRole("button", { name: dayName }));
}
