import { useState } from "react";
import { CalendarDays } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatGermanDate, parseIsoDate, toIsoDate } from "@/lib/format-date";

type DatePickerProps = {
    id: string;
    /** "2026-12-24", or "" when no date is picked yet. */
    value: string;
    onValueChange: (value: string) => void;
    /** Month the calendar opens on while no date is picked, e.g. the release year. */
    defaultMonth?: Date;
    invalid?: boolean;
    /** Offers "Clear date" for an optional date. */
    clearable?: boolean;
};

// Old videos and releases go back decades; upcoming releases may already be listed.
const firstMonth = new Date(1980, 0);
const lastMonth = new Date(new Date().getFullYear() + 1, 11);

/**
 * Instead of <input type="date">: that one shows the browser's format (12/24/2026)
 * and a light calendar, while the app writes dates as 24.12.2026 and is dark only.
 */
export function DatePicker({ id, value, onValueChange, defaultMonth, invalid = false, clearable = false }: DatePickerProps) {
    const [open, setOpen] = useState(false);
    const selected = value ? parseIsoDate(value) : undefined;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        aria-invalid={invalid || undefined}
                        className="w-full justify-between font-normal"
                    >
                        {value ? formatGermanDate(value) : <span className="text-muted-foreground">Pick a date</span>}
                        <CalendarDays />
                    </Button>
                }
            />
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="single"
                    selected={selected}
                    defaultMonth={selected ?? defaultMonth}
                    captionLayout="dropdown"
                    startMonth={firstMonth}
                    endMonth={lastMonth}
                    weekStartsOn={1}
                    onSelect={(date) => {
                        if (date) {
                            onValueChange(toIsoDate(date));
                            setOpen(false);
                        }
                    }}
                />
                {clearable && value && (
                    <div className="border-t p-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                                onValueChange("");
                                setOpen(false);
                            }}
                        >
                            Clear date
                        </Button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
