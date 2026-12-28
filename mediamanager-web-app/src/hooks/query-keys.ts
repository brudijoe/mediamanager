// All query keys in one place. Hooks reload each other's data (e.g. saving a video
// reloads the keywords), and that only works when both sides use the same key.
export const queryKeys = {
    albums: ["albums"],
    artists: ["artists"],
    discography: ["discography"],
    health: ["health"],
    keywords: ["keywords"],
    newVideos: ["new-videos"],
    relatedSuggestions: ["related-suggestions"],
    subscriptions: ["subscriptions"],
    system: ["system"],
    entertainmentChannels: ["entertainment-channels"],
    videos: ["videos"],
} as const;
