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
import { Input } from "@/components/ui/input"
import { Link2, Plus } from "lucide-react"
import { useState } from "react"
import { useCreateLink } from "@/hooks/useLinks"

export function DialogLink() {
    const [open, setOpen] = useState(false)
    const [link, setLink] = useState("")
    const createMutation = useCreateLink()

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()

        createMutation.mutate({
            url: link.trim(),
        }, {
            onSuccess: () => {
                setLink("")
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
                            Save the link now. You can add the artist, members, and rating after watching.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="grid gap-2 text-sm font-medium" htmlFor="link">
                        YouTube URL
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
                    </label>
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
                            disabled={createMutation.isPending || !link.trim()}
                        >
                            {createMutation.isPending ? "Saving…" : "Add link"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}