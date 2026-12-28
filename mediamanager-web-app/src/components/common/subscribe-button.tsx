import { useState } from "react";
import { Bell, BellRing, LoaderCircle } from "lucide-react";
import type { SubscribableChannelDto } from "@/api/subscriptions";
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
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { useSubscribe, useUnsubscribe } from "@/hooks/useSubscriptions";

type SubscribeButtonProps = {
    channel: SubscribableChannelDto;
    /** Right of the breadcrumb on the channel's page: outlined and with a text, which a list has no room for. */
    inHeader?: boolean;
};

/**
 * The bell of a channel: one click subscribes with the default rules. Unsubscribing asks first,
 * because it deletes the channel's rules.
 */
export function SubscribeButton({ channel, inHeader = false }: SubscribeButtonProps) {
    const subscribeMutation = useSubscribe();
    const unsubscribeMutation = useUnsubscribe();
    const [isAsking, setIsAsking] = useState(false);

    const isSubscribed = channel.subscription !== null;
    let label = `Subscribe to ${channel.name}`;
    let title = "Subscribe";
    let text = "Subscribe";
    let icon = <Bell aria-hidden="true" className="text-muted-foreground" />;
    if (subscribeMutation.isPending) {
        // The backend asks YouTube for the videos right away, which takes a moment.
        label = `Subscribing to ${channel.name}…`;
        title = "Subscribing…";
        text = "Subscribing…";
        icon = <LoaderCircle aria-hidden="true" className="animate-spin" />;
    } else if (isSubscribed) {
        label = `Unsubscribe from ${channel.name}`;
        title = "Unsubscribe";
        text = "Subscribed";
        icon = <BellRing aria-hidden="true" />;
    }

    function click() {
        // Not `disabled`: the button has the focus, which would get lost.
        if (subscribeMutation.isPending) {
            return;
        }
        if (isSubscribed) {
            unsubscribeMutation.reset();
            setIsAsking(true);
        } else {
            subscribeMutation.mutate(channel.youtubeChannelId);
        }
    }

    async function confirmUnsubscribe() {
        try {
            await unsubscribeMutation.mutateAsync(channel.youtubeChannelId);
        } catch {
            // Shown in the dialog.
            return;
        }
        setIsAsking(false);
    }

    return (
        <>
            <Button
                type="button"
                variant={inHeader ? "outline" : "ghost"}
                size={inHeader ? "default" : "icon-sm"}
                className={inHeader ? "w-8 px-0 sm:w-auto sm:px-2.5" : undefined}
                aria-label={label}
                title={title}
                onClick={click}
            >
                {icon}
                {inHeader && <span className="hidden sm:inline">{text}</span>}
            </Button>
            <Dialog open={isAsking} onOpenChange={setIsAsking}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Unsubscribe from this channel?</DialogTitle>
                        <DialogDescription className="break-words">
                            The rules of {channel.name} will be deleted, and its new videos leave the Overview.
                        </DialogDescription>
                    </DialogHeader>
                    <FieldError>{unsubscribeMutation.error?.message}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="button" variant="destructive" disabled={unsubscribeMutation.isPending} onClick={confirmUnsubscribe}>
                            <PendingLabel pending={unsubscribeMutation.isPending} label="Unsubscribe" pendingLabel="Unsubscribing…" />
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* An icon has no room for a message beside it. */}
            <Dialog open={subscribeMutation.isError} onOpenChange={() => subscribeMutation.reset()}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Could not subscribe</DialogTitle>
                    </DialogHeader>
                    <FieldError>{subscribeMutation.error?.message}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Close</Button>} />
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
