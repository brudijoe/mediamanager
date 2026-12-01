import { useState, type ReactNode } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function DialogOpenYouTubeLink({
    url,
    children,
}: {
    url: string;
    children: (openDialog: () => void) => ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {children(() => setOpen(true))}
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Open this link on YouTube?</DialogTitle>
                    <DialogDescription>
                        You are about to leave Subchecker and open this link on YouTube.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose
                        render={
                            <Button type="button" variant="outline">
                                Cancel
                            </Button>
                        }
                    />
                    <a
                        className={buttonVariants()}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setOpen(false)}
                    >
                        Continue to YouTube
                    </a>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
