import { useState, type ComponentProps, type SubmitEvent } from "react";
import { Pencil } from "lucide-react";
import type { SeriesRuleDto, SubscriptionRulesDto } from "@/api/subscriptions";
import { PendingLabel } from "@/components/common/pending-label";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { useSaveSubscriptionRules } from "@/hooks/useSubscriptions";
import { addSeries, limitOptions, NO_LIMIT } from "../rules";
import { RadioChips } from "./radio-chips";
import { SeriesField } from "./series-field";

const EVERYTHING_ELSE: ComponentProps<typeof RadioChips<SubscriptionRulesDto["everythingElse"]>>["options"] = [
    { value: "length", label: "By length" },
    { value: "show", label: "Show all" },
    { value: "hide", label: "Hide all" },
];

// In minutes. The two never overlap, so the shortest length cannot be above the longest one.
const SHORTEST = [3, 5, 10, 15, 20];
const LONGEST = [30, 45, 50, 60, 90];

type LimitFieldProps = {
    label: string;
    minutes: number[];
    /** The saved limit in seconds, null for none. */
    saved: number | null;
    seconds: number | null;
    onChange: (seconds: number | null) => void;
};

function LimitField({ label, minutes, saved, seconds, onChange }: LimitFieldProps) {
    return (
        <FieldSet className="min-w-0 gap-0">
            <FieldLegend variant="label" className="mb-2">{label}</FieldLegend>
            <RadioChips
                label={label}
                options={limitOptions(minutes, saved)}
                value={seconds === null ? NO_LIMIT : String(seconds)}
                onValueChange={(value) => onChange(value === NO_LIMIT ? null : Number(value))}
            />
        </FieldSet>
    );
}

type EditRulesDialogProps = {
    youtubeChannelId: string;
    rules: SubscriptionRulesDto;
};

/** Which new videos of a channel the Overview shows (ADR 0053). It names the rules, because "Edit" in the page's first row edits the channel. */
export function EditRulesDialog({ youtubeChannelId, rules }: EditRulesDialogProps) {
    const saveMutation = useSaveSubscriptionRules();
    const [open, setOpen] = useState(false);
    const [series, setSeries] = useState<SeriesRuleDto[]>(rules.series);
    const [typedSeries, setTypedSeries] = useState("");
    const [everythingElse, setEverythingElse] = useState(rules.everythingElse);
    const [minSeconds, setMinSeconds] = useState(rules.minSeconds);
    const [maxSeconds, setMaxSeconds] = useState(rules.maxSeconds);

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            setSeries(rules.series);
            setTypedSeries("");
            setEverythingElse(rules.everythingElse);
            setMinSeconds(rules.minSeconds);
            setMaxSeconds(rules.maxSeconds);
            saveMutation.reset();
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        saveMutation.mutate(
            { youtubeChannelId, rules: { series: addSeries(series, typedSeries), everythingElse, minSeconds, maxSeconds } },
            { onSuccess: () => setOpen(false) },
        );
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger render={<Button variant="outline"><Pencil aria-hidden="true" />Edit rules</Button>} />
            <ScrollableDialogContent
                title="Edit rules"
                description="Choose which new videos of this channel the Overview shows."
                fitContent
                onSubmit={submit}
                footer={(
                    <>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={saveMutation.isPending}>
                            <PendingLabel pending={saveMutation.isPending} label="Save rules" pendingLabel="Saving…" />
                        </Button>
                    </>
                )}
            >
                <SeriesField
                    youtubeChannelId={youtubeChannelId}
                    series={series}
                    onChange={setSeries}
                    typedName={typedSeries}
                    onTypedNameChange={setTypedSeries}
                />
                <FieldSet className="min-w-0 gap-0">
                    <FieldLegend variant="label" className="mb-2">Everything else</FieldLegend>
                    <RadioChips label="Everything else" options={EVERYTHING_ELSE} value={everythingElse} onValueChange={setEverythingElse} />
                </FieldSet>
                {everythingElse === "length" && (
                    <>
                        <LimitField label="Shortest length in minutes" minutes={SHORTEST} saved={rules.minSeconds} seconds={minSeconds} onChange={setMinSeconds} />
                        <LimitField label="Longest length in minutes" minutes={LONGEST} saved={rules.maxSeconds} seconds={maxSeconds} onChange={setMaxSeconds} />
                    </>
                )}
                <FieldError>{saveMutation.error?.message}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
