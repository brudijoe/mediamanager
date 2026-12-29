import type { HiddenVideoDto, SeriesRuleDto, SubscriptionDto, SubscriptionRulesDto } from "@/api/subscriptions";

const SECONDS_PER_MINUTE = 60;

/** The longest name of a series the backend accepts. */
export const MAX_SERIES_NAME_LENGTH = 100;

/** The value of the choice "No limit". */
export const NO_LIMIT = "none";

function toMinutes(seconds: number): string {
    return String(seconds / SECONDS_PER_MINUTE);
}

/** The limits to choose from, in seconds, and a saved one that is not among them, so it does not get lost. */
export function limitOptions(minutes: number[], saved: number | null): Array<{ value: string; label: string }> {
    const limits = new Set(minutes.map((minute) => minute * SECONDS_PER_MINUTE));
    if (saved !== null) {
        limits.add(saved);
    }
    const sortedLimits = [...limits].sort((first, second) => first - second);
    return [
        { value: NO_LIMIT, label: "No limit" },
        ...sortedLimits.map((seconds) => ({ value: String(seconds), label: toMinutes(seconds) })),
    ];
}

function lengthLabel({ minSeconds, maxSeconds }: SubscriptionRulesDto): string {
    if (minSeconds !== null && maxSeconds !== null) {
        return `${toMinutes(minSeconds)}–${toMinutes(maxSeconds)} min`;
    }
    if (minSeconds !== null) {
        return `From ${toMinutes(minSeconds)} min`;
    }
    if (maxSeconds !== null) {
        return `Up to ${toMinutes(maxSeconds)} min`;
    }
    return "Any length";
}

/** What happens to a video of no series: "5–50 min", "Shown" or "Hidden". */
export function everythingElseText(rules: SubscriptionRulesDto): string {
    if (rules.everythingElse === "length") {
        return lengthLabel(rules);
    }
    return rules.everythingElse === "show" ? "Shown" : "Hidden";
}

/** The names of the shown or hidden series, "—" without any. */
export function seriesText(rules: SubscriptionRulesDto, action: SeriesRuleDto["action"]): string {
    return rules.series.filter((entry) => entry.action === action).map((entry) => entry.name).join(", ") || "—";
}

/** The rules in a few words, for the info line of a channel: "5–50 min", "4 series". */
export function rulesLabels(rules: SubscriptionRulesDto): string[] {
    if (rules.everythingElse === "hide") {
        const shownCount = rules.series.filter((entry) => entry.action === "show").length;
        return [shownCount === 0 ? "Everything hidden" : `Only ${shownCount} series`];
    }

    const labels = [rules.everythingElse === "show" ? "Any length" : lengthLabel(rules)];
    if (rules.series.length > 0) {
        labels.push(`${rules.series.length} series`);
    }
    return labels;
}

/** The rules and how much they hide, for the info line of a channel; nothing without a subscription. */
export function subscriptionLabels(subscription: SubscriptionDto | null): string[] {
    if (subscription === null) {
        return [];
    }
    const labels = rulesLabels(subscription);
    if (subscription.hiddenCount > 0) {
        labels.push(`${subscription.hiddenCount} hidden`);
    }
    return labels;
}

/** In a few words, for the badge in a row of "Hidden videos". */
export function hiddenReasonText({ reason, seriesName }: HiddenVideoDto): string {
    switch (reason) {
        case "series":
            return `Series: ${seriesName}`;
        case "not-in-series":
            return "Not in a shown series";
        case "too-short":
            return "Too short";
        case "too-long":
            return "Too long";
        case "length-unknown":
            return "Length not known yet";
    }
}

/** Upper and lower case do not matter, like when the backend compares a series with a title. */
export function hasSeries(series: SeriesRuleDto[], name: string): boolean {
    const wanted = name.trim().toLowerCase();
    return series.some((entry) => entry.name.toLowerCase() === wanted);
}

/** One more series, hidden first: most are added to get rid of them. Nothing changes for an empty or known name. */
export function addSeries(series: SeriesRuleDto[], name: string): SeriesRuleDto[] {
    if (name.trim() === "" || hasSeries(series, name)) {
        return series;
    }
    return [...series, { name: name.trim(), action: "hide" }];
}
