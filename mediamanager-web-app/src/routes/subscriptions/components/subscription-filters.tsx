import { FiltersButton } from "@/components/layout/filters-button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SECTIONS, type Section } from "../sections";

/** The menu's value for "no filter". */
const ALL_CHANNELS = "";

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
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Belongs to</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        value={section ?? ALL_CHANNELS}
                        onValueChange={(value: string) => onSectionChange(value === ALL_CHANNELS ? null : value)}
                    >
                        <DropdownMenuRadioItem value={ALL_CHANNELS}>All channels</DropdownMenuRadioItem>
                        {SECTIONS.map((item) => (
                            <DropdownMenuRadioItem key={item.value} value={item.value}>{item.label}</DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
