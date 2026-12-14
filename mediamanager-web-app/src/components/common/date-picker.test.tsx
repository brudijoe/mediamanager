import { useState } from "react";
import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { pickDate } from "@/testing/pick-date";
import { DatePicker } from "./date-picker";

function Picker({ initialValue = "", clearable = false }: { initialValue?: string; clearable?: boolean }) {
    const [value, setValue] = useState(initialValue);
    return (
        <>
            <label htmlFor="date">Published on</label>
            <DatePicker id="date" value={value} onValueChange={setValue} clearable={clearable} />
            <output>{value || "empty"}</output>
        </>
    );
}

describe("DatePicker", () => {
    test("shows a placeholder until a date is picked", () => {
        render(<Picker />);

        expect(screen.getByRole("button", { name: "Published on" })).toHaveTextContent("Pick a date");
    });

    test("picks a date in the calendar and shows it the German way", async () => {
        const user = userEvent.setup();
        render(<Picker />);

        await pickDate(user, "Published on", "2025-12-01");

        expect(screen.getByRole("status")).toHaveTextContent("2025-12-01");
        expect(screen.getByRole("button", { name: "Published on" })).toHaveTextContent("01.12.2025");
    });

    test("clears an optional date", async () => {
        const user = userEvent.setup();
        render(<Picker initialValue="2024-03-15" clearable />);

        await user.click(screen.getByRole("button", { name: "Published on" }));
        await user.click(await screen.findByRole("button", { name: "Clear date" }));

        await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("empty"));
    });
});
