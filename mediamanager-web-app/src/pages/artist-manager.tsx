import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Search, ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import type { ArtistDto, ArtistInput, ArtistWithMembersDto, MemberDto, YouTubeChannelDto, YouTubeChannelInput } from "@/api/artists";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
    useDeleteLink,
    useDeleteVideoHighlight,
    useLinks,
    useSaveVideoHighlight,
    useUpdateLinkDetails,
} from "@/hooks/useLinks";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import {
    useArtists,
    useCreateArtist,
    useCreateMember,
    useCreateYouTubeChannel,
    useDeleteArtist,
    useDeleteMember,
    useDeleteYouTubeChannel,
    useUpdateArtist,
    useUpdateMember,
    useUpdateYouTubeChannel,
} from "@/hooks/useArtists";
// Import extracted dialog components
import { ArtistFormDialog } from "@/routes/artists/components/artist/artist-form-dialog";
import { DeleteArtistDialog } from "@/routes/artists/components/artist/delete-artist-dialog";
import { MemberFormDialog } from "@/routes/artists/components/member/member-form-dialog";
import { DeleteMemberDialog } from "@/routes/artists/components/member/delete-member-dialog";
import { YouTubeChannelFormDialog } from "@/routes/artists/components/youtube-channel/channel-form-dialog";
import { DeleteYouTubeChannelDialog } from "@/routes/artists/components/youtube-channel/delete-channel-dialog";
import { ArtistVideosTable } from "@/routes/artists/components/videos/artist-videos-table";
import { artistPath } from "@/lib/slug";

// Type aliases for save callbacks used in extracted components
type ArtistSave = (input: ArtistInput, onSuccess: () => void) => void;
type MemberSave = (
    input: { name: string; status: "active" | "former"; aliases: string[] },
    onSuccess: () => void,
) => void;
type YouTubeChannelSave = (input: YouTubeChannelInput, onSuccess: () => void) => void;

export function ArtistManager() {
    const { data: artists = [], isPending, isError } = useArtists();
    const { data: links = [], isPending: linksPending, isError: linksError } = useLinks();
    const [artistSearch, setArtistSearch] = useState("");
    const [selectedArtistId, setSelectedArtistId] = useState<number | null>(null);
    const [expandedArtistIds, setExpandedArtistIds] = useState<Set<number>>(() => new Set());
    const [expandedYouTubeChannelIds, setExpandedYouTubeChannelIds] = useState<Set<number>>(() => new Set());
    const [expandedYearIds, setExpandedYearIds] = useState<Set<string>>(() => new Set());
    const createMutation = useCreateArtist();
    const updateMutation = useUpdateArtist();
    const deleteMutation = useDeleteArtist();
    const createMemberMutation = useCreateMember();
    const updateMemberMutation = useUpdateMember();
    const deleteMemberMutation = useDeleteMember();
    const createYouTubeChannelMutation = useCreateYouTubeChannel();
    const updateYouTubeChannelMutation = useUpdateYouTubeChannel();
    const deleteYouTubeChannelMutation = useDeleteYouTubeChannel();
    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();
    const selectedArtist = artists.find((artist) => artist.id === selectedArtistId);

    function create(input: ArtistInput, onSuccess: () => void) {
        createMutation.mutate(input, { onSuccess });
    }

    function update(artist: ArtistDto): ArtistSave {
        return (input, onSuccess) => updateMutation.mutate({ ...input, id: artist.id }, { onSuccess });
    }

    function remove(id: number, onSuccess: () => void) {
        deleteMutation.mutate(id, { onSuccess });
    }

    function addMember(
        artistId: number,
        input: { name: string; status: "active" | "former"; aliases: string[] },
        onSuccess: () => void,
    ) {
        createMemberMutation.mutate({ artistId, ...input }, { onSuccess });
    }

    function editMember(member: MemberDto): MemberSave {
        return (input, onSuccess) => updateMemberMutation.mutate(
            { id: member.id, ...input },
            { onSuccess },
        );
    }

    function removeMember(id: number, onSuccess: () => void) {
        deleteMemberMutation.mutate(id, { onSuccess });
    }

    function addYouTubeChannel(
        artistId: number,
        input: YouTubeChannelInput,
        onSuccess: () => void,
    ) {
        createYouTubeChannelMutation.mutate({ artistId, ...input }, { onSuccess });
    }

    function editYouTubeChannel(channel: YouTubeChannelDto): YouTubeChannelSave {
        return (input, onSuccess) => updateYouTubeChannelMutation.mutate(
            { id: channel.id, ...input },
            { onSuccess },
        );
    }

    function removeYouTubeChannel(id: number, onSuccess: () => void) {
        deleteYouTubeChannelMutation.mutate(id, { onSuccess });
    }

    function renderArtistList() {
        if (isPending) {
            return <p role="status" className="rounded-xl border p-4 text-sm">Loading artists…</p>;
        }
        if (isError) {
            return (
                <p role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm text-destructive">
                    Artists could not be loaded.
                </p>
            );
        }
        if (artists.length === 0) {
            return (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                    No artists yet. Add an artist before saving a link.
                </p>
            );
        }

        const normalizedSearch = artistSearch.trim().toLocaleLowerCase();
        const filteredArtists = artists.filter((artist: ArtistWithMembersDto) =>
            `${artist.name} ${artist.genre ?? ""}`.toLocaleLowerCase().includes(normalizedSearch),
        );

        if (filteredArtists.length === 0) {
            return (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                    No artists match your search.
                </p>
            );
        }

        if (selectedArtistId === null) {
            return (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredArtists.map((artist) => {
                        const videoCount = links.filter((link) =>
                            link.artistId === artist.id && link.status === "watched").length;
                        return (
                            <Card key={artist.id} className="p-0">
                                <Link
                                    to={artistPath(artist.name)}
                                    className="block h-auto w-full rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                                    aria-label={`Open ${artist.name}`}
                                >
                                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                        <span className="truncate font-semibold">{artist.name}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {artist.genre ?? "Genre not set"} · {videoCount} {videoCount === 1 ? "video" : "videos"}
                                        </span>
                                    </span>
                                </Link>
                            </Card>
                        );
                    })}
                </div>
            );
        }

        return (
            <div className="grid gap-3">
                {filteredArtists
                    .filter((artist) => artist.id === selectedArtistId)
                    .map((artist: ArtistWithMembersDto) => {
                        const membersExpanded = expandedArtistIds.has(artist.id);
                        const channelsExpanded = expandedYouTubeChannelIds.has(artist.id);
                        const channelsId = `artist-${artist.id}-youtube-channels`;
                        const membersId = `artist-${artist.id}-members`;
                        const artistLinks = links.filter((link) =>
                            link.artistId === artist.id && link.status === "watched");
                        const linksByYear = new Map<string, typeof artistLinks>();
                        for (const link of artistLinks) {
                            const year = link.publishedAt?.slice(0, 4) ?? "Unknown year";
                            linksByYear.set(year, [...(linksByYear.get(year) ?? []), link]);
                        }
                        const years = [...linksByYear.keys()].sort((first, second) => {
                            if (first === "Unknown year") return 1;
                            if (second === "Unknown year") return -1;
                            return second.localeCompare(first);
                        });
                        let videosByYearContent: ReactNode;
                        if (linksPending) {
                            videosByYearContent = <p role="status" className="text-sm text-muted-foreground">Loading videos…</p>;
                        } else if (linksError) {
                            videosByYearContent = <p role="alert" className="text-sm text-destructive">Videos could not be loaded.</p>;
                        } else if (years.length === 0) {
                            videosByYearContent = <p className="text-sm text-muted-foreground">No videos assigned to this artist yet.</p>;
                        } else {
                            videosByYearContent = (
                                <div className="grid min-w-0 w-full gap-2">
                                    {years.map((year) => {
                                        const yearId = `${artist.id}-${year}`;
                                        const yearLinks = linksByYear.get(year) ?? [];
                                        return (
                                            <Collapsible
                                                key={yearId}
                                                open={expandedYearIds.has(yearId)}
                                                onOpenChange={(open) => setExpandedYearIds((current) => {
                                                    const next = new Set(current);
                                                    if (open) next.add(yearId);
                                                    else next.delete(yearId);
                                                    return next;
                                                })}
                                                className="min-w-0 w-full rounded-lg border p-3"
                                            >
                                                <CollapsibleTrigger
                                                    render={
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            className="w-full justify-between px-2.5"
                                                            aria-label={`${year} videos (${yearLinks.length})`}
                                                        />
                                                    }
                                                >
                                                    <span>{year}</span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {yearLinks.length} {yearLinks.length === 1 ? "video" : "videos"}
                                                    </span>
                                                </CollapsibleTrigger>
                                                <CollapsibleContent className="min-w-0 pt-2">
                                                    <ArtistVideosTable
                                                        artistName={artist.name}
                                                        artistMembers={artist.members}
                                                        year={year}
                                                        links={yearLinks}
                                                        pendingLinkId={deleteLinkMutation.isPending
                                                            ? deleteLinkMutation.variables
                                                            : undefined}
                                                        errorLinkId={deleteLinkMutation.variables}
                                                        deleteError={deleteLinkMutation.error?.message}
                                                        updatePendingLinkId={updateLinkMutation.isPending
                                                            ? updateLinkMutation.variables?.id
                                                            : undefined}
                                                        updateErrorLinkId={updateLinkMutation.variables?.id}
                                                        updateError={updateLinkMutation.error?.message}
                                                        saveHighlightPendingLinkId={saveHighlightMutation.isPending
                                                            ? saveHighlightMutation.variables?.linkId
                                                            : undefined}
                                                        saveHighlightPendingId={saveHighlightMutation.isPending
                                                            ? saveHighlightMutation.variables?.highlightId
                                                            : undefined}
                                                        saveHighlightErrorLinkId={saveHighlightMutation.variables?.linkId}
                                                        saveHighlightErrorId={saveHighlightMutation.variables?.highlightId}
                                                        saveHighlightError={saveHighlightMutation.error?.message}
                                                        deleteHighlightPendingLinkId={deleteHighlightMutation.isPending
                                                            ? deleteHighlightMutation.variables?.linkId
                                                            : undefined}
                                                        deleteHighlightPendingId={deleteHighlightMutation.isPending
                                                            ? deleteHighlightMutation.variables?.highlightId
                                                            : undefined}
                                                        deleteHighlightErrorLinkId={deleteHighlightMutation.variables?.linkId}
                                                        deleteHighlightErrorId={deleteHighlightMutation.variables?.highlightId}
                                                        deleteHighlightError={deleteHighlightMutation.error?.message}
                                                        onDelete={(id, onSuccess) => deleteLinkMutation.mutate(
                                                            id,
                                                            { onSuccess },
                                                        )}
                                                        onUpdate={(id, details, onSuccess) => updateLinkMutation.mutate(
                                                            { id, details },
                                                            { onSuccess },
                                                        )}
                                                        onSaveHighlight={(linkId, highlightId, highlight, onSuccess) =>
                                                            saveHighlightMutation.mutate(
                                                                { linkId, highlightId, highlight },
                                                                { onSuccess },
                                                            )}
                                                        onDeleteHighlight={(linkId, highlightId, onSuccess) =>
                                                            deleteHighlightMutation.mutate(
                                                                { linkId, highlightId },
                                                                { onSuccess },
                                                            )}
                                                    />
                                                </CollapsibleContent>
                                            </Collapsible>
                                        );
                                    })}
                                </div>
                            );
                        }

                        return (
                            <Card key={artist.id} className="gap-3 p-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <h3 id="artists-heading" className="truncate font-semibold">{artist.name}</h3>
                                        <p className="text-sm text-muted-foreground">{artist.genre ?? "Genre not set"}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        <ArtistFormDialog
                                            artist={artist}
                                            isPending={updateMutation.isPending}
                                            error={updateMutation.error?.message}
                                            onSave={update(artist)}
                                        />
                                        <DeleteArtistDialog
                                            artist={artist}
                                            hasMembers={artist.members.length > 0}
                                            isPending={deleteMutation.isPending}
                                            error={deleteMutation.error?.message}
                                            onDelete={remove}
                                        />
                                    </div>
                                </div>
                                <div className="min-w-0">
                                    <Separator className="mb-3" />
                                    <div className="min-w-0">
                                        <Collapsible
                                            open={channelsExpanded}
                                            onOpenChange={(open) => setExpandedYouTubeChannelIds((current) => {
                                                const next = new Set(current);
                                                if (open) next.add(artist.id);
                                                else next.delete(artist.id);
                                                return next;
                                            })}
                                            className="grid min-w-0 grid-cols-1 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-x-2"
                                        >
                                            <CollapsibleTrigger
                                                render={
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="w-full min-w-0 justify-start whitespace-normal text-left"
                                                        aria-controls={channelsId}
                                                    />
                                                }
                                            >
                                                {channelsExpanded
                                                    ? <ChevronUp aria-hidden="true" />
                                                    : <ChevronDown aria-hidden="true" />}
                                                YouTube channels ({artist.youtubeChannels.length})
                                            </CollapsibleTrigger>
                                            <div className="justify-self-end sm:col-start-2 sm:row-start-1">
                                                <YouTubeChannelFormDialog
                                                    artistId={artist.id}
                                                    isPending={createYouTubeChannelMutation.isPending}
                                                    error={createYouTubeChannelMutation.error?.message}
                                                    onSave={addYouTubeChannel}
                                                />
                                            </div>
                                            <CollapsibleContent id={channelsId} keepMounted className="col-span-full min-w-0">
                                                {artist.youtubeChannels.length > 0 ? (
                                                    <ul className="grid min-w-0 gap-2 pt-2">
                                                        {artist.youtubeChannels.map((channel: YouTubeChannelDto) => (
                                                            <li key={channel.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border p-2 sm:items-center">
                                                                <DialogOpenYouTubeLink
                                                                    url={channel.url}
                                                                    dialogTitle={`Open ${channel.name} on YouTube?`}
                                                                    dialogDescription="You are about to leave Mediamanager and open this channel's videos on YouTube."
                                                                >
                                                                    {(openDialog) => (
                                                                        <Button
                                                                            type="button"
                                                                            variant="link"
                                                                            className="h-auto min-w-0 max-w-full justify-start whitespace-normal p-0 text-left"
                                                                            onClick={() => openDialog()}
                                                                        >
                                                                            <span className="min-w-0 break-words">{channel.name}</span>
                                                                            <span className="shrink-0 text-muted-foreground">/videos</span>
                                                                        </Button>
                                                                    )}
                                                                </DialogOpenYouTubeLink>
                                                                <span className="flex shrink-0 gap-1">
                                                                    <YouTubeChannelFormDialog
                                                                        artistId={artist.id}
                                                                        channel={channel}
                                                                        isPending={updateYouTubeChannelMutation.isPending}
                                                                        error={updateYouTubeChannelMutation.error?.message}
                                                                        onSave={(channelArtistId, input, onSuccess) => {
                                                                            if (channelArtistId === artist.id) {
                                                                                editYouTubeChannel(channel)(input, onSuccess);
                                                                            }
                                                                        }}
                                                                    />
                                                                    <DeleteYouTubeChannelDialog
                                                                        channel={channel}
                                                                        isPending={deleteYouTubeChannelMutation.isPending}
                                                                        error={deleteYouTubeChannelMutation.error?.message}
                                                                        onDelete={removeYouTubeChannel}
                                                                    />
                                                                </span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                ) : (
                                                    <p className="pt-2 text-sm text-muted-foreground">No YouTube channels added yet.</p>
                                                )}
                                            </CollapsibleContent>
                                        </Collapsible>
                                    </div>
                                    <Separator className="my-3" />
                                    <div className="mb-3 space-y-2">
                                        <h4 className="text-sm font-medium">Videos by year</h4>
                                        {videosByYearContent}
                                    </div>
                                    <div className="mb-2">
                                        <div>
                                            <Collapsible
                                                open={membersExpanded}
                                                onOpenChange={(open) => setExpandedArtistIds((current) => {
                                                    const next = new Set(current);
                                                    if (open) next.add(artist.id);
                                                    else next.delete(artist.id);
                                                    return next;
                                                })}
                                                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2"
                                            >
                                                <CollapsibleTrigger
                                                    render={
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="-ml-2 justify-start"
                                                            aria-controls={membersId}
                                                        />
                                                    }
                                                >
                                                    {membersExpanded
                                                        ? <ChevronUp aria-hidden="true" />
                                                        : <ChevronDown aria-hidden="true" />}
                                                    Members ({artist.members.length})
                                                </CollapsibleTrigger>
                                                <MemberFormDialog
                                                    artistId={artist.id}
                                                    isPending={createMemberMutation.isPending}
                                                    error={createMemberMutation.error?.message}
                                                    onSave={addMember}
                                                />
                                                <CollapsibleContent id={membersId} keepMounted className="col-span-2 min-w-0">
                                                    {artist.members.length > 0 ? (
                                                        <ul className="grid min-w-0 gap-2 pt-2">
                                                            {artist.members.map((member: MemberDto) => (
                                                                <li key={member.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border p-2 text-sm sm:items-center">
                                                                    <span className="min-w-0 break-words">
                                                                        <span className="font-medium">{member.name}</span>
                                                                        <span className="ml-2 text-xs text-muted-foreground">
                                                                            {member.status === "active" ? "Active" : "Former"}
                                                                        </span>
                                                                        {member.aliases.length > 0 && (
                                                                            <span className="ml-2 text-muted-foreground">
                                                                                {member.aliases.join(", ")}
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                    <span className="flex shrink-0 gap-1">
                                                                        <MemberFormDialog
                                                                            artistId={artist.id}
                                                                            member={member}
                                                                            isPending={updateMemberMutation.isPending}
                                                                            error={updateMemberMutation.error?.message}
                                                                            onSave={(memberArtistId, input, onSuccess) => {
                                                                                if (memberArtistId === artist.id) {
                                                                                    editMember(member)(input, onSuccess);
                                                                                }
                                                                            }}
                                                                        />
                                                                        <DeleteMemberDialog
                                                                            member={member}
                                                                            isPending={deleteMemberMutation.isPending}
                                                                            error={deleteMemberMutation.error?.message}
                                                                            onDelete={removeMember}
                                                                        />
                                                                    </span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    ) : (
                                                        <p className="pt-2 text-sm text-muted-foreground">
                                                            No members added yet.
                                                        </p>
                                                    )}
                                                </CollapsibleContent>
                                            </Collapsible>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
            </div>
        );
    }

    return (
        <section className="space-y-4" aria-labelledby="artists-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
                {selectedArtist ? (
                    <Button type="button" variant="ghost" onClick={() => setSelectedArtistId(null)}>
                        <ArrowLeft aria-hidden="true" />
                        All artists
                    </Button>
                ) : (
                    <>
                        <div>
                            <h2 id="artists-heading" className="text-xl font-semibold">Artists</h2>
                            <p className="text-sm text-muted-foreground">Choose an artist to browse its videos by year.</p>
                        </div>
                        <ArtistFormDialog
                            isPending={createMutation.isPending}
                            error={createMutation.error?.message}
                            onSave={create}
                        />
                    </>
                )}
            </div>
            {!selectedArtist && !isPending && !isError && artists.length > 0 && (
                <div className="relative">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        aria-label="Search artists"
                        placeholder="Search artists by name or genre"
                        value={artistSearch}
                        onChange={(event) => setArtistSearch(event.target.value)}
                        className="pl-9"
                    />
                </div>
            )}
            {renderArtistList()}
        </section>
    );
}
