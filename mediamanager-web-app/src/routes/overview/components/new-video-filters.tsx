import { FilterChoice } from "@/components/layout/filter-choice";
import { FiltersButton } from "@/components/layout/filters-button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NewVideoFiltersProps = {
    channels: Array<{ id: string; name: string }>;
    /** Null shows the videos of all channels. */
    channelId: string | null;
    onChannelChange: (channelId: string | null) => void;
};

/** "Filters" menu of the new videos: one channel. */
export function NewVideoFilters({ channels, channelId, onChannelChange }: NewVideoFiltersProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<FiltersButton />} />
            <DropdownMenuContent align="end" className="w-auto">
                <FilterChoice
                    label="Channel"
                    allLabel="All channels"
                    options={channels.map((channel) => ({ value: channel.id, label: channel.name }))}
                    value={channelId}
                    onChange={onChannelChange}
                />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
