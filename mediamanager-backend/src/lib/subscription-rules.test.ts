import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { type SubscriptionRules, applySubscriptionRules } from './subscription-rules.js';

const MINUTE = 60;
const DEFAULT_RULES: SubscriptionRules = { series: [], everythingElse: 'length', minSeconds: 5 * MINUTE, maxSeconds: 50 * MINUTE };

function show(...names: string[]) {
    return names.map((name) => ({ name, action: 'show' as const }));
}
function hide(...names: string[]) {
    return names.map((name) => ({ name, action: 'hide' as const }));
}

function decide(title: string, durationSeconds: number | null, rules: Partial<SubscriptionRules> = {}) {
    const decision = applySubscriptionRules({ title, durationSeconds }, { ...DEFAULT_RULES, ...rules });
    return decision.isShown ? 'shown' : decision.reason;
}

describe('applySubscriptionRules', () => {
    it('filters by length, both limits included', () => {
        assert.equal(decide('Behind', 5 * MINUTE - 1), 'too-short');
        assert.equal(decide('Behind', 5 * MINUTE), 'shown');
        assert.equal(decide('Behind', 50 * MINUTE), 'shown');
        assert.equal(decide('Behind', 50 * MINUTE + 1), 'too-long');
        assert.equal(decide('Behind', null), 'length-unknown');
    });

    it('ignores a limit that was removed', () => {
        assert.equal(decide('Live', 3 * 60 * MINUTE, { maxSeconds: null }), 'shown');
        assert.equal(decide('Teaser', 10, { minSeconds: null }), 'shown');
        assert.equal(decide('Premiere', null, { minSeconds: null, maxSeconds: null }), 'shown');
    });

    it('lets the series decide before the length', () => {
        const rules = { series: [...show('SSSnack'), ...hide('SecretBase')] };
        assert.equal(decide('딸기공주🍓 | SSSnack', 159, rules), 'shown');
        assert.equal(decide('딸기공주🍓 | SSSnack', null, rules), 'shown');
        assert.deepEqual(
            applySubscriptionRules({ title: 'S13 Nien | SecretBase season2', durationSeconds: 351 }, { ...DEFAULT_RULES, ...rules }),
            { isShown: false, reason: 'series', seriesName: 'SecretBase' },
        );
    });

    it('shows a video whose title names a shown and a hidden series', () => {
        const rules = { series: [...hide('운명의 미소녀'), ...show('SIGNAL')] };
        assert.equal(decide('네가 있어야 할 곳은 내 옆자리🫂 | 운명의 미소녀 Behind | SIGNAL 261125', 293, rules), 'shown');
        assert.equal(decide('EP.6 귀여워서 지구 부술 뻔했네… | 운명의 미소녀 💌 서아', 263, rules), 'series');
    });

    it('can hide or show everything that is in no series', () => {
        assert.equal(decide('Behind | Day MIXX', 687, { series: show('PICK NMIXX'), everythingElse: 'hide' }), 'not-in-series');
        assert.equal(decide('Teaser', 10, { everythingElse: 'show' }), 'shown');
    });

    it('finds a series in other cases, spaces and decorated letters', () => {
        assert.equal(decide('vlog |  pick   nmixx', 10, { series: show('PICK NMIXX') }), 'shown');
        assert.equal(decide('𝕊𝕀𝔾ℕ𝔸𝕃 261224', 10, { series: show('signal') }), 'shown');
        // The donut shop is no "PICK NMIXX".
        assert.equal(decide('A PICK N MIXX donut shop', 10, { series: show('PICK NMIXX') }), 'too-short');
    });

    // The newest 30 videos of real channels on 2026-12-28, with the rules the user wants for them.
    it('keeps the wanted videos of real channels', () => {
        const file = new URL('./fixtures/subscribed-channel-videos.json', import.meta.url);
        const videosByChannel = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Array<{ title: string; durationSeconds: number }>>;
        const rulesByChannel: Record<string, Partial<SubscriptionRules>> = {
            tripleS: { series: [...show('SSSnack', 'SIGNAL'), ...hide('SecretBase', '운명의 미소녀')] },
            PandanimRS: { maxSeconds: 45 * MINUTE },
            MangoNimYT: { maxSeconds: null },
            NMIXX: { series: show('PICK NMIXX'), everythingElse: 'hide' },
        };

        const shownCounts = Object.entries(rulesByChannel).map(([channel, rules]) => [
            channel,
            videosByChannel[channel].filter((video) => decide(video.title, video.durationSeconds, rules) === 'shown').length,
        ]);

        assert.deepEqual(Object.fromEntries(shownCounts), { tripleS: 17, PandanimRS: 14, MangoNimYT: 27, NMIXX: 3 });
    });
});
