import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

type ChoiceChipsProps<T extends string | number> = {
    /**
     * Members and keywords look like their badges on the video page
     * (MemberBadges, KeywordBadges); a status looks like a member.
     */
    kind: "member" | "keyword" | "status";
    options: { value: T; label: string }[];
    selected: T[];
    onToggle: (value: T) => void;
    /** Shown as chosen, but cannot be changed here (e.g. keywords that come from highlights). */
    locked?: T[];
};

/**
 * Choices as the badges of the video page, but clickable: each is as wide as
 * its name and they wrap like words, so many fit in a row. A chosen one is
 * filled. All choices stay visible, and nothing opens a popup (the
 * extension's overlay cannot show one).
 */
export function ChoiceChips<T extends string | number>({ kind, options, selected, onToggle, locked = [] }: ChoiceChipsProps<T>) {
    let unchosen: "outline" | "secondary" = "outline";
    let unchosenHover = "hover:bg-muted";
    if (kind === "keyword") {
        unchosen = "secondary";
        unchosenHover = "hover:bg-secondary/80";
    }

    return (
        <div className="flex flex-wrap gap-1">
            {options.map((option) => {
                const isLocked = locked.includes(option.value);
                const chosen = isLocked || selected.includes(option.value);
                return (
                    <Badge
                        key={option.value}
                        variant={chosen ? "default" : unchosen}
                        className={cn(
                            "max-w-full cursor-pointer truncate disabled:cursor-not-allowed disabled:opacity-50",
                            chosen ? "hover:bg-primary/80" : unchosenHover,
                        )}
                        render={(
                            <button
                                type="button"
                                aria-pressed={chosen}
                                disabled={isLocked}
                                onClick={() => onToggle(option.value)}
                            />
                        )}
                    >
                        {option.label}
                    </Badge>
                );
            })}
        </div>
    );
}
