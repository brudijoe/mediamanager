import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, vi } from "vitest";
import { test as it } from "@/testing/msw/test";
import { storedImagesHandler } from "@/testing/msw/images";
import type { MemberDto } from "@/api/artists";
import { MemberFormDialog } from "./member-form-dialog";

const soomin: MemberDto = {
    id: 3,
    artistId: 1,
    idolId: null,
    name: "SooMin",
    status: "active",
    aliases: [],
    imageSourceUrl: null,
    imageFile: null,
    imageFocusX: 50,
    imageFocusY: 25,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

/** Serves a 100 × 200 portrait, so the circle has room to move up and down. */
async function portraitPictureHandler() {
    const canvas = new OffscreenCanvas(100, 200);
    canvas.getContext("2d")?.fillRect(0, 0, 100, 200);
    const bytes = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
    return http.get("/api/images/:kind/:file", () => new HttpResponse(bytes, { headers: { "Content-Type": "image/png" } }));
}

/** Opens the dialog and waits until the picture has loaded, so the circle is there. */
async function openPicker(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const picker = within(screen.getByRole("dialog")).getByRole("button", { name: /^Picture focus/ });
    await waitFor(() => expect(picker.querySelector("img")?.naturalWidth).toBe(100));
    return picker;
}

/** Presses at `from` and lets go at `to`, both as share of the element's width and height. */
async function drag(user: ReturnType<typeof userEvent.setup>, element: Element, from: [number, number], to: [number, number]) {
    const box = element.getBoundingClientRect();
    const point = ([x, y]: [number, number]) => ({ clientX: box.left + box.width * x, clientY: box.top + box.height * y });
    await user.pointer([
        { keys: "[MouseLeft>]", target: element, coords: point(from) },
        { coords: point(to) },
        { keys: "[/MouseLeft]" },
    ]);
}

const withPicture: MemberDto = { ...soomin, imageSourceUrl: "https://kprofiles.com/soomin.jpg", imageFile: "members/a.jpg" };
// Its own file name, because the browser keeps the square test picture of members/a.jpg.
const withPortrait: MemberDto = { ...withPicture, imageFile: "members/portrait.png" };

function renderDialog(props: { member?: MemberDto; isPending?: boolean } = {}) {
    const onSave = vi.fn();
    render(
        <MemberFormDialog
            artistId={1}
            member={props.member}
            isPending={props.isPending ?? false}
            onSave={onSave}
        />,
    );
    return { onSave, user: userEvent.setup() };
}

describe("MemberFormDialog", () => {
    it("discards unsaved input when the user cancels", async () => {
        const { onSave, user } = renderDialog({ member: soomin });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        await user.clear(within(screen.getByRole("dialog")).getByLabelText("Display name"));
        await user.type(within(screen.getByRole("dialog")).getByLabelText("Display name"), "Typo");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        // Opening again shows the saved name, not the cancelled input.
        await user.click(screen.getByRole("button", { name: "Edit" }));
        expect(within(screen.getByRole("dialog")).getByLabelText("Display name")).toHaveValue("SooMin");
        expect(onSave).not.toHaveBeenCalled();
    });

    it("names the submit button after adding a member", async () => {
        const { onSave, user } = renderDialog();

        await user.click(screen.getByRole("button", { name: "Add member" }));
        const dialog = screen.getByRole("dialog");
        await user.type(within(dialog).getByLabelText("Display name"), "SeoYeon");
        await user.click(within(dialog).getByRole("button", { name: "Add member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            { name: "SeoYeon", status: "active", aliases: [], imageSourceUrl: null },
            expect.any(Function),
        );
    });

    it("sends the picture link and removes the picture when the field is emptied", async ({ worker }) => {
        worker.use(storedImagesHandler);
        const { onSave, user } = renderDialog({
            member: { ...soomin, imageSourceUrl: "https://kprofiles.com/soomin.jpg", imageFile: "members/a.jpg" },
        });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        const input = within(screen.getByRole("dialog")).getByLabelText("Picture link");
        expect(input).toHaveValue("https://kprofiles.com/soomin.jpg");
        await user.clear(input);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ name: "SooMin", imageSourceUrl: null }),
            expect.any(Function),
        );
    });

    it("saves the picture focus chosen with the arrow keys", async ({ worker }) => {
        worker.use(storedImagesHandler);
        const { onSave, user } = renderDialog({ member: withPicture });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        const picker = within(screen.getByRole("dialog")).getByRole("button", { name: /^Picture focus/ });
        picker.focus();
        await user.keyboard("{ArrowUp}{ArrowUp}{ArrowRight}");
        expect(picker).toHaveAccessibleName("Picture focus: 55 % from the left, 15 % from the top");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" }));

        expect(onSave).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ imageFocusX: 55, imageFocusY: 15 }),
            expect.any(Function),
        );
    });

    it("moves the circle with the pointer when it is dragged", async ({ worker }) => {
        worker.use(await portraitPictureHandler());
        const { onSave, user } = renderDialog({ member: withPortrait });
        const picker = await openPicker(user);

        // The circle covers the upper half (12.5 % to 62.5 % of the height) at focus y 25.
        await drag(user, picker, [0.5, 0.375], [0.5, 0.625]);
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" }));

        // A quarter of the height moves the circle half of the way it can go.
        expect(onSave).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ imageFocusX: 50, imageFocusY: 75 }),
            expect.any(Function),
        );
    });

    it("moves the circle to a point next to it that is clicked", async ({ worker }) => {
        worker.use(await portraitPictureHandler());
        const { user } = renderDialog({ member: withPortrait });
        const picker = await openPicker(user);

        await drag(user, picker, [0.5, 0.05], [0.5, 0.05]);

        expect(picker).toHaveAccessibleName("Picture focus: 50 % from the left, 0 % from the top");
    });

    it("moves the focus when the picture in the round preview is dragged", async ({ worker }) => {
        worker.use(await portraitPictureHandler());
        const { user } = renderDialog({ member: withPortrait });
        const picker = await openPicker(user);
        const avatar = await within(screen.getByRole("dialog")).findByRole("img", { name: "Picture of SooMin" });

        // Pulling the picture up shows more of its lower part.
        await drag(user, avatar, [0.5, 0.5], [0.5, 0.25]);

        expect(picker).toHaveAccessibleName("Picture focus: 50 % from the left, 50 % from the top");
    });

    it("hides the picture focus for a new picture link and leaves it to the backend", async ({ worker }) => {
        worker.use(storedImagesHandler);
        const { onSave, user } = renderDialog({ member: withPicture });

        await user.click(screen.getByRole("button", { name: "Edit" }));
        const dialog = screen.getByRole("dialog");
        const input = within(dialog).getByLabelText("Picture link");
        await user.clear(input);
        await user.type(input, "https://kprofiles.com/new.jpg");

        expect(within(dialog).queryByRole("button", { name: /^Picture focus/ })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Save member" }));
        expect(onSave.mock.calls[0][1]).not.toHaveProperty("imageFocusY");
    });

    it("shows Adding… while a new member is being saved", async () => {
        const { user } = renderDialog({ isPending: true });

        await user.click(screen.getByRole("button", { name: "Add member" }));

        expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Adding…" })).toBeDisabled();
    });

    it("names the submit button after saving an existing member", async () => {
        const { user } = renderDialog({ member: soomin });

        await user.click(screen.getByRole("button", { name: "Edit" }));

        expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Save member" })).toBeEnabled();
    });
});
