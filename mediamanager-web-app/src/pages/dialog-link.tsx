import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Link2, Plus } from "lucide-react"
import { useState } from "react"
import { useCreateLink } from "@/hooks/useLinks"
import { useArtists } from "@/hooks/useArtists"

export function DialogLink() {
    const [open, setOpen] = useState(false)
    const [link, setLink] = useState("")
    const [artistId, setArtistId] = useState("")
    const [isCollaboration, setIsCollaboration] = useState(false)
    const [memberIds, setMemberIds] = useState<number[]>([])
    const createMutation = useCreateLink()
    const {
        data: artists = [],
        isPending: artistsPending,
        isError: artistsError,
    } = useArtists()
    const selectedArtist = artists.find((artist) => artist.id === Number(artistId))
    const availableMembers = isCollaboration
        ? artists.flatMap((artist) => artist.members.map((member) => ({
            ...member,
            artistName: artist.name,
        })))
        : selectedArtist?.members.map((member) => ({
            ...member,
            artistName: selectedArtist.name,
        })) ?? []

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (!artistId) return

        createMutation.mutate({
            url: link.trim(),
            artistId: Number(artistId),
            isCollaboration,
            memberIds,
        }, {
            onSuccess: () => {
                setLink("")
                setArtistId("")
                setIsCollaboration(false)
                setMemberIds([])
                setOpen(false)
            },
        })
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={
                <Button className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 shadow-lg sm:bottom-6 sm:left-1/2 sm:right-auto sm:-translate-x-1/2" size="lg">
                    <Plus aria-hidden="true" />
                    Add link
                </Button>} />
            <DialogContent className="sm:max-w-xl">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Add a YouTube video</DialogTitle>
                        <DialogDescription>
                            Choose the main artist and mark collaborations when needed.
                        </DialogDescription>
                    </DialogHeader>
                    <FieldGroup>
                        <Field>
                            <Label htmlFor="artist">Main artist</Label>
                            <select
                                id="artist"
                                name="artist"
                                required
                                value={artistId}
                                onChange={(event) => {
                                    setArtistId(event.target.value)
                                    setMemberIds([])
                                }}
                                disabled={artistsPending || artists.length === 0}
                                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                                <option value="">Select an artist</option>
                                {artists.map((artist) => (
                                    <option key={artist.id} value={artist.id}>
                                        {artist.name}{artist.genre ? ` · ${artist.genre}` : ""}
                                    </option>
                                ))}
                            </select>
                            {artists.length === 0 && !artistsPending && (
                                <p
                                    role={artistsError ? "alert" : undefined}
                                    className={artistsError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
                                >
                                    {artistsError
                                        ? "Artists could not be loaded."
                                        : "Add an artist before saving a video."}
                                </p>
                            )}
                        </Field>
                        <Field>
                            <Label htmlFor="link">YouTube URL</Label>
                            <div className="relative">
                                <Link2
                                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <Input
                                    id="link"
                                    name="link"
                                    type="text"
                                    inputMode="url"
                                    className="h-11 bg-background/60 pl-10"
                                    placeholder="https://www.youtube.com/watch?v=..."
                                    required
                                    value={link}
                                    onChange={(event) => setLink(event.target.value)}
                                />
                            </div>
                        </Field>
                        <div className="grid gap-3">
                            <label className="flex items-center gap-2 text-sm font-medium">
                                <Input
                                    type="checkbox"
                                    checked={isCollaboration}
                                    onChange={(event) => {
                                        setIsCollaboration(event.target.checked)
                                    }}
                                    className="size-4 min-w-4 p-0"
                                />
                                Crossover / collaboration
                            </label>
                            {artistId && (
                                <fieldset className="grid gap-2">
                                    <legend className="text-sm font-medium">
                                        Members in the video (optional)
                                    </legend>
                                    {availableMembers.length > 0 ? (
                                        <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
                                            {availableMembers.map((member) => (
                                                <label key={member.id} className="flex items-center gap-2 text-sm">
                                                    <Input
                                                        type="checkbox"
                                                        checked={memberIds.includes(member.id)}
                                                        onChange={(event) => setMemberIds((current) =>
                                                            event.target.checked
                                                                ? [...current, member.id]
                                                                : current.filter((id) => id !== member.id),
                                                        )}
                                                        className="size-4 min-w-4 p-0"
                                                    />
                                                    <span>
                                                        {member.name}
                                                        {member.status === "former" && " (former)"}
                                                        {isCollaboration && ` · ${member.artistName}`}
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            No members have been added to this artist yet.
                                        </p>
                                    )}
                                </fieldset>
                            )}
                        </div>
                    </FieldGroup>
                    {createMutation.isError && (
                        <p role="alert" className="text-sm text-destructive">
                            {createMutation.error.message}
                        </p>
                    )}
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button
                            type="submit"
                            className="gap-2 font-semibold"
                            disabled={createMutation.isPending || artistsPending || artists.length === 0 || !artistId}
                        >
                            {createMutation.isPending ? "Saving…" : "Add link"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}