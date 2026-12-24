import { useState, type SubmitEvent, type ReactElement } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import type { MemberDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { DEFAULT_IMAGE_FOCUS, type ImageFocus } from "@/lib/image-focus";
import { PictureFocusPicker } from "./picture-focus-picker";

type MemberSave = (
    artistId: number,
    input: {
        name: string;
        status: "active" | "former";
        aliases: string[];
        imageSourceUrl: string | null;
        imageFocusX?: number;
        imageFocusY?: number;
    },
    onSuccess: () => void,
) => void;

type MemberFormDialogProps = {
    artistId: number;
    member?: MemberDto;
    isPending: boolean;
    error?: string;
    onSave: MemberSave;
    /** Custom open button, e.g. the pencil icon on the member page. */
    trigger?: ReactElement;
}

const MEMBER_STATUS_ITEMS = [
    { label: "Active member", value: "active" },
    { label: "Former member", value: "former" },
] as const;

function savedFocus(member: MemberDto | undefined): ImageFocus {
    if (!member) return DEFAULT_IMAGE_FOCUS;
    return { x: member.imageFocusX, y: member.imageFocusY };
}

/**
 * Dialog for creating or editing a band member.
 * Collects member name, aliases (for search), and membership status.
 */
export function MemberFormDialog({ artistId, member, isPending, error, onSave, trigger }: MemberFormDialogProps) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(member?.name ?? "");
    const [status, setStatus] = useState<"active" | "former">(member?.status ?? "active");
    const [aliases, setAliases] = useState(member?.aliases.join(", ") ?? "");
    const [imageSourceUrl, setImageSourceUrl] = useState(member?.imageSourceUrl ?? "");
    const [focus, setFocus] = useState<ImageFocus>(savedFocus(member));

    // The focus can only be chosen on the stored picture. A new link is downloaded on save,
    // and the backend starts it at the default focus.
    const canChooseFocus = Boolean(member?.imageFile) && imageSourceUrl.trim() === member?.imageSourceUrl;

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;

        onSave(
            artistId,
            {
                name: trimmedName,
                status,
                aliases: [...new Set(aliases.split(",").map((alias) => alias.trim()).filter(Boolean))],
                // An empty field removes the picture.
                imageSourceUrl: imageSourceUrl.trim() || null,
                ...(canChooseFocus ? { imageFocusX: focus.x, imageFocusY: focus.y } : {}),
            },
            () => setOpen(false),
        );
    }

    function handleOpenChange(nextOpen: boolean) {
        // Fill the form on every open, so it shows the current member and not old, unsaved input.
        if (nextOpen) {
            setName(member?.name ?? "");
            setStatus(member?.status ?? "active");
            setAliases(member?.aliases.join(", ") ?? "");
            setImageSourceUrl(member?.imageSourceUrl ?? "");
            setFocus(savedFocus(member));
        }
        setOpen(nextOpen);
    }

    // The button names what happens, so it differs between adding and editing.
    const submitLabel = member ? "Save member" : "Add member";
    const pendingLabel = member ? "Saving…" : "Adding…";

    const defaultTrigger = (
        <Button type="button" variant={member ? "ghost" : "outline"} size="sm">
            {member ? "Edit" : "Add member"}
        </Button>
    );

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger render={trigger ?? defaultTrigger} />
            {/* Scrolls, because the picture focus makes the form taller than a phone screen. */}
            <ScrollableDialogContent
                title={member ? `Edit ${member.name}` : "Add a member"}
                description="Add the member name and searchable spellings such as Korean or romanized names."
                onSubmit={handleSubmit}
                fitContent
                footer={
                    <>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button type="submit" disabled={isPending || !name.trim()}>
                            <PendingLabel pending={isPending} label={submitLabel} pendingLabel={pendingLabel} />
                        </Button>
                    </>
                }
            >
                <Field>
                    <FieldLabel htmlFor="member-name">Display name</FieldLabel>
                    <Input
                        id="member-name"
                        required
                        maxLength={100}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="member-aliases">Search aliases (comma-separated)</FieldLabel>
                    <Input
                        id="member-aliases"
                        maxLength={1000}
                        placeholder="Soomin, 수민, Kim Soo-min"
                        value={aliases}
                        onChange={(event) => setAliases(event.target.value)}
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="member-picture">Picture link</FieldLabel>
                    <Input
                        id="member-picture"
                        type="url"
                        maxLength={2048}
                        placeholder="https://kprofiles.com/…/soomin.jpg"
                        value={imageSourceUrl}
                        onChange={(event) => setImageSourceUrl(event.target.value)}
                    />
                    <FieldDescription>
                        The picture is downloaded once and kept, so it stays even if the page goes offline.
                    </FieldDescription>
                </Field>
                {canChooseFocus && member?.imageFile && (
                    <Field>
                        <FieldLabel htmlFor="member-picture-focus">Picture focus</FieldLabel>
                        <PictureFocusPicker
                            imageFile={member.imageFile}
                            name={member.name}
                            focus={focus}
                            onFocusChange={setFocus}
                        />
                        <FieldDescription>Drag the circle onto the face, or drag the picture inside the round preview.</FieldDescription>
                    </Field>
                )}
                <Field>
                    <FieldLabel htmlFor="member-status">Membership status</FieldLabel>
                    <Select
                        items={MEMBER_STATUS_ITEMS}
                        value={status}
                        onValueChange={(value) => {
                            const selectedStatus = MEMBER_STATUS_ITEMS.find((item) => item.value === value);
                            if (selectedStatus) setStatus(selectedStatus.value);
                        }}
                    >
                        <SelectTrigger id="member-status" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                <SelectLabel>Membership</SelectLabel>
                                {MEMBER_STATUS_ITEMS.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </Field>
                <FieldError>{error}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
