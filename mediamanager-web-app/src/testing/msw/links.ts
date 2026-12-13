import { testLink } from "@/testing/link-fixtures";
import type { LinkDto } from "@/types/types";
import { http } from "./http";

/**
 * A fake links backend that remembers changes, like the real one: after
 * adding, deleting, or saving a video, the next `GET /links` returns the new
 * list. Tests add `backend.handlers` to the worker and can check
 * `backend.links` to see what was saved.
 */
export function createLinkBackend(initialLinks: LinkDto[]) {
    let links = [...initialLinks];

    function findLink(id: string) {
        return links.find((link) => link.id === Number(id));
    }

    function replaceLink(updated: LinkDto) {
        links = links.map((link) => (link.id === updated.id ? updated : link));
    }

    const handlers = [
        http.get("/links", ({ response }) => response(200).json({ links })),

        http.post("/links", async ({ request, response }) => {
            const { url } = await request.json();
            const link: LinkDto = {
                ...testLink,
                id: Math.max(0, ...links.map((item) => item.id)) + 1,
                url,
                status: "to-watch",
            };
            links = [...links, link];
            return response(201).json(link);
        }),

        http.patch("/links/{id}", async ({ params, request, response }) => {
            const link = findLink(params.id);
            if (!link) {
                return response(404).json({ error: "Link not found" });
            }

            const details = await request.json();
            replaceLink({
                ...link,
                description: details.description,
                publishedAt: details.publishedAt,
                rating: details.rating,
                status: details.status,
                artistId: details.artistId,
                isCollaboration: details.isCollaboration,
                keywords: details.keywords,
                // The fake only knows the members the video already has.
                members: link.members.filter((member) => details.memberIds.includes(member.id)),
                positionSeconds: details.positionSeconds ?? link.positionSeconds,
            });
            return response(200).json(details);
        }),

        http.delete("/links/{id}", ({ params, response }) => {
            links = links.filter((link) => link.id !== Number(params.id));
            return response(204).empty();
        }),

        // Like a successful check on YouTube: English subtitles were found.
        http.post("/links/{id}/refresh", ({ params, response }) => {
            const link = findLink(params.id);
            if (!link) {
                return response(404).json({ error: "Link not found" });
            }

            const refreshed = {
                ...link,
                englishSubtitles: true,
                subtitleCheckedAt: new Date().toISOString(),
                subtitleCheckFailed: false,
            };
            replaceLink(refreshed);
            return response(200).json(refreshed);
        }),
    ];

    return {
        handlers,
        /** The videos as the fake backend has them now. */
        get links() {
            return links;
        },
    };
}
