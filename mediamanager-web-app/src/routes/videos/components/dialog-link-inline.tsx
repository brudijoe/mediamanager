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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Link2, Plus } from "lucide-react"
import { useState } from "react"
import { useCreateVideo } from "@/hooks/useVideos"

type DialogLinkInlineProps = {
    /** Sizes the trigger to its place, e.g. `w-full` below the To-Watch column. */
    className?: string
}

export function DialogLinkInline({ className }: DialogLinkInlineProps) {
    const [open, setOpen] = useState(false)
    const [link, setLink] = useState("")
    const createMutation = useCreateVideo()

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
            <DialogTrigger
                render={
                    <Button type="button" variant="outline" size="sm" className={className}>
                        <Plus aria-hidden="true" />
                        Add link
                    </Button>
                }
            />
            <DialogContent className="sm:max-w-lg">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Add a YouTube video</DialogTitle>
                        <DialogDescription>
                            Save the link now. You can add the artist, members, and rating after watching.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="link">YouTube URL</FieldLabel>
                        <InputGroup>
                            <InputGroupInput
                                id="link"
                                name="link"
                                type="text"
                                inputMode="url"
                                maxLength={2048}
                                placeholder="https://www.youtube.com/watch?v=..."
                                required
                                value={link}
                                onChange={(event) => setLink(event.target.value)}
                            />
                            <InputGroupAddon>
                                <Link2 aria-hidden="true" />
                            </InputGroupAddon>
                        </InputGroup>
                    </Field>
                    <FieldError>{createMutation.isError ? createMutation.error.message : undefined}</FieldError>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button
                            type="submit"
                            className="gap-2 font-semibold"
                            disabled={createMutation.isPending || !link.trim()}
                        >
                            {createMutation.isPending ? "Adding…" : "Add link"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
