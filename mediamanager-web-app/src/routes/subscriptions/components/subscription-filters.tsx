import { FilterChoice } from "@/components/layout/filter-choice";
import { FiltersButton } from "@/components/layout/filters-button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SECTIONS, type Section } from "../sections";

type SubscriptionFiltersProps = {
    /** Null shows the channels of all sections. */
    section: Section | null;
    onSectionChange: (section: string | null) => void;
};

/** "Filters" menu of the subscriptions: the part of the app the channels belong to. */
export function SubscriptionFilters({ section, onSectionChange }: SubscriptionFiltersProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<FiltersButton />} />
            <DropdownMenuContent align="end" className="w-auto">
                <FilterChoice label="Belongs to" allLabel="All channels" options={SECTIONS} value={section} onChange={onSectionChange} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
