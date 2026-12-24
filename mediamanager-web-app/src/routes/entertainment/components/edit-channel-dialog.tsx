import { useState, type SubmitEvent } from "react";
import type { EntertainmentChannelDto, EntertainmentChannelStatus } from "@/api/entertainment";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { PendingLabel } from "@/components/common/pending-label";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateEntertainmentChannel } from "@/hooks/useEntertainment";

const STATUS_ITEMS: { label: string; value: EntertainmentChannelStatus }[] = [
    { label: "Active", value: "active" },
    { label: "Inactive", value: "inactive" },
];

/**
 * Pencil on the channel's page. Only the status can be changed: name and picture come from YouTube,
 * and with another link it would be another channel.
 */
export function EditChannelDialog({ channel }: { channel: EntertainmentChannelDto }) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState(channel.status);
    const update = useUpdateEntertainmentChannel();

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            setStatus(channel.status);
            update.reset();
        }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        update.mutate({ id: channel.id, status }, { onSuccess: () => setOpen(false) });
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger render={<EditIconButton thing="channel" />} />
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>{`Edit ${channel.name}`}</DialogTitle>
                        <DialogDescription>
                            An inactive channel uploads nothing new. It keeps its videos and is listed under &quot;Only inactive&quot;.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="entertainment-channel-status">Status</FieldLabel>
                        <Select items={STATUS_ITEMS} value={status} onValueChange={(value) => setStatus(value as EntertainmentChannelStatus)}>
                            <SelectTrigger id="entertainment-channel-status" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    <SelectLabel>Status</SelectLabel>
                                    {STATUS_ITEMS.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <FieldError>{update.error?.message}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={update.isPending}>
                            <PendingLabel pending={update.isPending} label="Save channel" pendingLabel="Saving…" />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
