import type { SubscriptionDto } from "@/api/subscriptions";
import { DetailRow, FlowingDetailList } from "@/components/common/detail-card";
import { WarningAlert } from "@/components/common/warning-alert";
import { StatusSection } from "@/components/layout/status-board";
import { Card } from "@/components/ui/card";
import { formatAge } from "@/lib/format-date";
import { everythingElseText, seriesText } from "../rules";
import { EditRulesDialog } from "./edit-rules-dialog";
import { HiddenVideos } from "./hidden-videos";

/** One line: without a picture beside them, the rules stand next to each other on a wide screen (at `lg:` two and two). */
const RULES_HEIGHT = 20;

type SubscriptionSectionProps = {
    youtubeChannelId: string;
    subscription: SubscriptionDto;
    /** When the subscription was loaded, in ms, for "Last check". */
    loadedAt: number;
};

/** The rules of a subscribed channel and the videos they hide (ADR 0053), in one card, because one explains the other. */
export function SubscriptionSection({ youtubeChannelId, subscription, loadedAt }: SubscriptionSectionProps) {
    let lastCheck = "—";
    if (subscription.lastCheckedAt !== null) {
        lastCheck = formatAge(new Date(subscription.lastCheckedAt), new Date(loadedAt));
    }

    return (
        <StatusSection
            title="Subscription"
            action={<EditRulesDialog youtubeChannelId={youtubeChannelId} rules={subscription} />}
        >
            {subscription.lastCheckFailed && (
                <WarningAlert title="The last check failed">
                    YouTube did not answer, so new videos may be missing. The app tries again at the next check.
                </WarningAlert>
            )}
            <Card className="gap-2 p-2">
                {/* 8px of its own, like the rows of the videos. */}
                <div className="p-2">
                    <FlowingDetailList pictureHeight={RULES_HEIGHT}>
                        <DetailRow label="Shown series">{seriesText(subscription, "show")}</DetailRow>
                        <DetailRow label="Hidden series">{seriesText(subscription, "hide")}</DetailRow>
                        <DetailRow label="Everything else">{everythingElseText(subscription)}</DetailRow>
                        <DetailRow label="Last check">{lastCheck}</DetailRow>
                    </FlowingDetailList>
                </div>
                <div className="border-t pt-2">
                    <HiddenVideos youtubeChannelId={youtubeChannelId} />
                </div>
            </Card>
        </StatusSection>
    );
}
