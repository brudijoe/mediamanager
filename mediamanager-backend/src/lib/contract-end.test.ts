import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { estimateContractEnd } from './contract-end.js';

describe('estimateContractEnd', () => {
    it('estimates 7 years after the debut', (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-26T12:00:00') });
        assert.deepEqual(estimateContractEnd({ status: 'active', debutDate: '2023-02-13' }), { date: '2030-02-13', likelyRenewed: false });
    });

    it('expects a new contract for an artist who is active for longer', (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-26T12:00:00') });
        assert.deepEqual(estimateContractEnd({ status: 'active', debutDate: '2015-10-20' }), { date: '2022-10-20', likelyRenewed: true });
    });

    it('estimates nothing for disbanded artists and without a debut date', () => {
        assert.equal(estimateContractEnd({ status: 'disbanded', debutDate: '2018-10-29' }), null);
        assert.equal(estimateContractEnd({ status: 'active', debutDate: null }), null);
    });
});
