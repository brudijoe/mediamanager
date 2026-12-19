/** The background tells the overlay that the server reported a change (ADR 0016). */
export const DATA_CHANGED_MESSAGE = "data-changed";

type NotifyDependencies = {
    /** The ids of the open tabs whose address matches the pattern. */
    findTabs: (urlPattern: string) => Promise<number[]>;
    /** Tells the page in the tab to reload its data. */
    notify: (tabId: number) => Promise<unknown>;
};

/** Tells every open tab that matches the pattern that something changed. */
export async function notifyTabs(urlPattern: string, dependencies: NotifyDependencies): Promise<void> {
    const tabIds = await dependencies.findTabs(urlPattern);
    // A tab that is closing or still loading must not stop the others.
    await Promise.all(tabIds.map((tabId) => dependencies.notify(tabId).catch(() => {})));
}
