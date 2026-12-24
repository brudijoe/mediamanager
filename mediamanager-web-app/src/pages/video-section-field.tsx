import { InfoAlert } from "@/components/common/info-alert";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { VideoDto } from "@/types/types";

/** The part of the app a video belongs to. */
export type VideoSection = "artists" | "entertainment";

type VideoSectionFieldProps = {
    video: Pick<VideoDto, "id" | "channelName" | "channelId" | "entertainmentChannelId">;
    value: VideoSection;
    onValueChange: (section: VideoSection) => void;
};

/**
 * Where the video belongs. A channel of Entertainment is recognized, so there is nothing to
 * choose; any other channel can be added to Entertainment here (ADR 0035).
 */
export function VideoSectionField({ video, value, onValueChange }: VideoSectionFieldProps) {
    const channelName = video.channelName ?? "This channel";

    if (video.entertainmentChannelId !== null) {
        return (
            <InfoAlert title="Recognized as Entertainment">
                {channelName} is one of your Entertainment channels.
            </InfoAlert>
        );
    }
    // Only the channel id connects a video to Entertainment.
    if (!video.channelId) {
        return null;
    }

    const artistsId = `video-section-artists-${video.id}`;
    const entertainmentId = `video-section-entertainment-${video.id}`;
    return (
        <FieldSet className="gap-3">
            <FieldLegend variant="label">Belongs to</FieldLegend>
            <RadioGroup
                aria-label="Belongs to"
                className="flex flex-wrap gap-x-6 gap-y-2"
                value={value}
                onValueChange={(section) => onValueChange(section as VideoSection)}
            >
                <Field orientation="horizontal" className="w-auto items-center gap-2">
                    <RadioGroupItem id={artistsId} value="artists" />
                    <FieldLabel htmlFor={artistsId} className="font-normal">Artists</FieldLabel>
                </Field>
                <Field orientation="horizontal" className="w-auto items-center gap-2">
                    <RadioGroupItem id={entertainmentId} value="entertainment" />
                    <FieldLabel htmlFor={entertainmentId} className="font-normal">Entertainment</FieldLabel>
                </Field>
            </RadioGroup>
            {value === "entertainment" && (
                // Said before saving, because it moves more than this one video.
                <InfoAlert title="The channel will be added to Entertainment">
                    {channelName} and all its videos then appear there, and new ones are recognized.
                </InfoAlert>
            )}
        </FieldSet>
    );
}
