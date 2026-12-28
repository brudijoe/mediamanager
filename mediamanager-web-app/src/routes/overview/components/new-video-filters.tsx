import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** The menu's value for "no filter"; a channel's id is never empty. */
const ALL_CHANNELS = "";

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
            <DropdownMenuTrigger
                render={
                    <Button type="button" variant="outline">
                        <ListFilter aria-hidden="true" />
                        Filters
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Channel</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        value={channelId ?? ALL_CHANNELS}
                        onValueChange={(value: string) => onChannelChange(value === ALL_CHANNELS ? null : value)}
                    >
                        <DropdownMenuRadioItem value={ALL_CHANNELS}>All channels</DropdownMenuRadioItem>
                        {channels.map((channel) => (
                            <DropdownMenuRadioItem key={channel.id} value={channel.id}>{channel.name}</DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
