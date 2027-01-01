import { screen } from "@testing-library/react";
import { describe, expect } from "vitest";
import { http } from "@/testing/msw/http";
import { makeArtist, makeMember } from "@/testing/msw/artists";
import { test } from "@/testing/msw/test";
import { renderWithQueryClient } from "@/testing/render-with-query-client";
import { useArtists } from "./useArtists";
import { useDeleteVideoHighlight } from "./useVideos";

function MemberHighlights() {
    const { data: artists = [] } = useArtists();
    const deleteHighlight = useDeleteVideoHighlight();
    return (
        <>
            <p>{artists[0]?.members[0].highlightCount} highlights</p>
            <button onClick={() => deleteHighlight.mutate({ videoId: 1, highlightId: 10 })}>Delete</button>
        </>
    );
}

describe("useDeleteVideoHighlight", () => {
    test("reloads the artists, because the members carry their number of highlights", async ({ worker }) => {
        let highlightCount = 2;
        worker.use(
            http.get("/artists", ({ response }) => response(200).json({
                artists: [makeArtist({ members: [makeMember({ id: 22, name: "ChaeWon", highlightCount })] })],
            })),
            http.delete("/videos/{id}/highlights/{highlightId}", ({ response }) => {
                highlightCount -= 1;
                return response(204).empty();
            }),
        );
        const { user } = renderWithQueryClient(<MemberHighlights />);
        expect(await screen.findByText("2 highlights")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Delete" }));
        expect(await screen.findByText("1 highlights")).toBeInTheDocument();
    });
});
