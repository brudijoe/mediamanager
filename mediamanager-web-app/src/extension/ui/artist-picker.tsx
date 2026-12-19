import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Artist } from "../lib/types";

// Enough to find the artist while typing, without filling the overlay.
const MAX_MATCHES = 8;

type ArtistPickerProps = {
    artists: Artist[];
    artistId: number | null;
    onChange: (artistId: number) => void;
    /** Default "Artist"; e.g. "Add artist to the collaboration" with artistId null. */
    label?: string;
};

/**
 * Like `ArtistCombobox`, but as buttons: a popup would open outside the
 * overlay (and outside the player in fullscreen).
 */
export function ArtistPicker({ artists, artistId, onChange, label = "Artist" }: ArtistPickerProps) {
    const inputId = useId();
    const [search, setSearch] = useState("");
    const chosen = artists.find((artist) => artist.id === artistId);
    const term = search.trim().toLowerCase();
    const matches = term === ""
        ? []
        : artists.filter((artist) => artist.name.toLowerCase().includes(term) && artist.id !== artistId).slice(0, MAX_MATCHES);

    return (
        <FieldSet className="gap-2">
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <div className="flex flex-wrap items-center gap-1.5">
                {chosen && (
                    <Button type="button" size="sm" aria-pressed="true">
                        {chosen.name}
                    </Button>
                )}
                <Input
                    id={inputId}
                    className="w-48"
                    value={search}
                    placeholder={chosen ? "Change the artist" : "Search the artist"}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            {matches.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {matches.map((artist) => (
                        <Button
                            key={artist.id}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                onChange(artist.id);
                                setSearch("");
                            }}
                        >
                            {artist.name}
                        </Button>
                    ))}
                </div>
            )}
        </FieldSet>
    );
}
