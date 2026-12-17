import type { ReactNode } from "react";

type ProfileLayoutProps = {
    /** The profile card: picture, name, facts and edit. */
    profile: ReactNode;
    /** What belongs to the profile, e.g. the highlights. */
    children: ReactNode;
};

/**
 * A profile page: the profile card as a 320px column on the left, its content on the right.
 * A card as wide as the page would stay mostly empty, because a picture and a few facts are
 * narrow; in the column the picture sits above the facts and fills the card. Phones stack both.
 */
export function ProfileLayout({ profile, children }: ProfileLayoutProps) {
    return (
        // items-start: the card keeps its own height next to a long list.
        <div className="grid items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
            {profile}
            <div className="min-w-0">{children}</div>
        </div>
    );
}
