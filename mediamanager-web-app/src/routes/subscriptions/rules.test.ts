import { describe, expect, test } from "vitest";
import type { SubscriptionRulesDto } from "@/api/subscriptions";
import { makeSubscription } from "@/testing/msw/subscriptions";
import { rulesLabels } from "./rules";

const show = { name: "PICK NMIXX", action: "show" } as const;
const hide = { name: "SecretBase", action: "hide" } as const;

const cases: Array<[Partial<SubscriptionRulesDto>, string[]]> = [
    [{}, ["5–50 min"]],
    [{ maxSeconds: null }, ["From 5 min"]],
    [{ minSeconds: null }, ["Up to 50 min"]],
    [{ minSeconds: null, maxSeconds: null }, ["Any length"]],
    [{ series: [show, hide] }, ["5–50 min", "2 series"]],
    [{ everythingElse: "show", series: [hide] }, ["Any length", "1 series"]],
    // A hidden series adds nothing when everything else is hidden, too.
    [{ everythingElse: "hide", series: [show, hide] }, ["Only 1 series"]],
    [{ everythingElse: "hide", series: [hide] }, ["Everything hidden"]],
];

describe("rulesLabels", () => {
    test.each(cases)("%j reads %j", (rules, labels) => {
        expect(rulesLabels(makeSubscription(rules))).toEqual(labels);
    });
});
