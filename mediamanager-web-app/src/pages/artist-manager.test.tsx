import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ArtistWithMembersDto } from "@/api/artists"
import { ArtistManager } from "./artist-manager"

const mocks = vi.hoisted(() => ({
    useArtists: vi.fn(),
    useCreateArtist: vi.fn(),
    useUpdateArtist: vi.fn(),
    useDeleteArtist: vi.fn(),
    useCreateMember: vi.fn(),
    useUpdateMember: vi.fn(),
    useDeleteMember: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    createMember: vi.fn(),
    updateMember: vi.fn(),
    deleteMember: vi.fn(),
}))

vi.mock("@/hooks/useArtists", () => ({
    useArtists: mocks.useArtists,
    useCreateArtist: mocks.useCreateArtist,
    useUpdateArtist: mocks.useUpdateArtist,
    useDeleteArtist: mocks.useDeleteArtist,
    useCreateMember: mocks.useCreateMember,
    useUpdateMember: mocks.useUpdateMember,
    useDeleteMember: mocks.useDeleteMember,
}))

function configureHooks(artists: ArtistWithMembersDto[] = [{
    id: 1,
    name: "tripleS",
    genre: "K-Pop",
    members: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
}]) {
    mocks.useArtists.mockReturnValue({ data: artists, isPending: false, isError: false })
    mocks.useCreateArtist.mockReturnValue({ mutate: mocks.create, isPending: false })
    mocks.useUpdateArtist.mockReturnValue({ mutate: mocks.update, isPending: false })
    mocks.useDeleteArtist.mockReturnValue({ mutate: mocks.remove, isPending: false })
    mocks.useCreateMember.mockReturnValue({ mutate: mocks.createMember, isPending: false })
    mocks.useUpdateMember.mockReturnValue({ mutate: mocks.updateMember, isPending: false })
    mocks.useDeleteMember.mockReturnValue({ mutate: mocks.deleteMember, isPending: false })
}

beforeEach(() => {
    configureHooks()
    mocks.create.mockReset()
    mocks.update.mockReset()
    mocks.remove.mockReset()
    mocks.createMember.mockReset()
    mocks.updateMember.mockReset()
    mocks.deleteMember.mockReset()
})

describe("ArtistManager", () => {
    it("shows artists and their genre", () => {
        render(<ArtistManager />)

        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument()
        expect(screen.getByText("K-Pop")).toBeInTheDocument()
    })

    it("filters artists by name and genre", async () => {
        const user = userEvent.setup()
        configureHooks([
            {
                id: 1,
                name: "tripleS",
                genre: "K-Pop",
                members: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
            {
                id: 2,
                name: "BTS",
                genre: "K-Pop",
                members: [],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            },
        ])
        render(<ArtistManager />)

        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "trip")

        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument()
        expect(screen.queryByRole("heading", { name: "BTS" })).not.toBeInTheDocument()

        await user.clear(screen.getByRole("searchbox", { name: "Search artists" }))
        await user.type(screen.getByRole("searchbox", { name: "Search artists" }), "k-pop")
        expect(screen.getByRole("heading", { name: "tripleS" })).toBeInTheDocument()
        expect(screen.getByRole("heading", { name: "BTS" })).toBeInTheDocument()
    })

    it("collapses member lists and lets each artist expand them", async () => {
        const user = userEvent.setup()
        configureHooks([{
            id: 1,
            name: "tripleS",
            genre: "K-Pop",
            members: [{
                id: 10,
                artistId: 1,
                name: "SooMin",
                status: "active",
                aliases: ["Soomin"],
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            }],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        }])
        render(<ArtistManager />)

        const toggle = screen.getByRole("button", { name: "Members (1)" })
        expect(toggle).toHaveAttribute("aria-expanded", "false")
        expect(screen.getByText("SooMin")).not.toBeVisible()

        await user.click(toggle)
        expect(toggle).toHaveAttribute("aria-expanded", "true")
        expect(screen.getByText("SooMin")).toBeVisible()

        await user.click(toggle)
        expect(toggle).toHaveAttribute("aria-expanded", "false")
        expect(screen.getByText("SooMin")).not.toBeVisible()
    })

    it("creates an artist with an optional genre", async () => {
        const user = userEvent.setup()
        configureHooks([])
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Add artist" }))
        await user.type(screen.getByLabelText("Artist name"), "BTS")
        await user.type(screen.getByLabelText("Music genre (optional)"), "K-Pop")
        await user.click(screen.getByRole("button", { name: "Save" }))

        expect(mocks.create).toHaveBeenCalledWith(
            { name: "BTS", genre: "K-Pop" },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })

    it("adds a member with searchable alternate spellings", async () => {
        const user = userEvent.setup()
        render(<ArtistManager />)

        await user.click(screen.getByRole("button", { name: "Add member" }))
        await user.type(screen.getByLabelText("Display name"), "SooMin")
        await user.type(screen.getByLabelText("Search aliases (comma-separated)"), "Soomin, 수민")
        await user.selectOptions(screen.getByLabelText("Membership status"), "former")
        await user.click(screen.getByRole("button", { name: "Save" }))

        expect(mocks.createMember).toHaveBeenCalledWith(
            { artistId: 1, name: "SooMin", status: "former", aliases: ["Soomin", "수민"] },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        )
    })
})
