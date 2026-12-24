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

/** The menu's value for "no filter"; a topic is never empty. */
const ALL_TOPICS = "";

type TopicFilterProps = {
    topics: string[];
    /** Null shows the channels of all topics. */
    value: string | null;
    onValueChange: (topic: string | null) => void;
};

/** "Filters" menu with the topics the channels have. */
export function TopicFilter({ topics, value, onValueChange }: TopicFilterProps) {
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
                    <DropdownMenuLabel>Topic</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        value={value ?? ALL_TOPICS}
                        onValueChange={(topic: string) => onValueChange(topic === ALL_TOPICS ? null : topic)}
                    >
                        <DropdownMenuRadioItem value={ALL_TOPICS}>All topics</DropdownMenuRadioItem>
                        {topics.map((topic) => (
                            <DropdownMenuRadioItem key={topic} value={topic}>{topic}</DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
