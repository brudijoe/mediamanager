import type { LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type ProfilePictureProps = {
    /** The stored picture as the API returns it, e.g. "members/<uuid>.jpg", or null. */
    imageFile: string | null;
    name: string;
    /** Shown in the placeholder, e.g. User for members and Tv for channels. */
    placeholderIcon: LucideIcon;
    /** Size classes, e.g. "size-12" or "size-32"; shadcn's own sizes stop at 40px. */
    className?: string;
};

/**
 * Round picture of a member or channel. The backend keeps these pictures itself
 * (served at /api/images/…), so they stay when the source page goes offline.
 * Until the picture has loaded, and when there is none, the placeholder shows.
 */
export function ProfilePicture({ imageFile, name, placeholderIcon: PlaceholderIcon, className }: ProfilePictureProps) {
    return (
        <Avatar className={className}>
            {imageFile && <AvatarImage src={`/api/images/${imageFile}`} alt={`Picture of ${name}`} />}
            <AvatarFallback role="img" aria-label={`No picture for ${name}`}>
                {/* Scales with the avatar like the album cover placeholder, so it is not an icon size. */}
                <PlaceholderIcon aria-hidden="true" className="size-1/2" />
            </AvatarFallback>
        </Avatar>
    );
}
