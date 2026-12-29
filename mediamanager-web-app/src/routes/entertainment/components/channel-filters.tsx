import { FilterChoice } from "@/components/layout/filter-choice";
import { FiltersButton } from "@/components/layout/filters-button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ChannelFiltersProps = {
    topics: string[];
    /** Null shows the channels of all topics. */
    topic: string | null;
    onTopicChange: (topic: string | null) => void;
    /** Without an inactive channel the filter would only lead to an empty list. */
    hasInactive: boolean;
    onlyInactive: boolean;
    onOnlyInactiveChange: (onlyInactive: boolean) => void;
};

/** "Filters" menu of the channels: a topic, and the inactive ones, like "Only disbanded" for artists. */
export function ChannelFilters({ topics, topic, onTopicChange, hasInactive, onlyInactive, onOnlyInactiveChange }: ChannelFiltersProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<FiltersButton />} />
            <DropdownMenuContent align="end" className="w-auto">
                {topics.length > 0 && (
                    <FilterChoice
                        label="Topic"
                        allLabel="All topics"
                        options={topics.map((name) => ({ value: name, label: name }))}
                        value={topic}
                        onChange={onTopicChange}
                    />
                )}
                {topics.length > 0 && hasInactive && <DropdownMenuSeparator />}
                {hasInactive && (
                    <DropdownMenuCheckboxItem checked={onlyInactive} onCheckedChange={onOnlyInactiveChange}>
                        Only inactive
                    </DropdownMenuCheckboxItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
