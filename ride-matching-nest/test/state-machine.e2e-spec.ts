/**
 * Pure unit tests for the ride state machine.
 * No database or NestJS module needed — tests the transition map directly.
 */
import {
    getTransition,
    getValidNextStatuses,
    isTerminal,
    VALID_TRANSITIONS,
    type RideStatusValue,
} from '../src/modules/rides/ride-state-machine';

describe('Ride State Machine', () => {
    // ── Happy-path forward transitions ──────────────────────────────

    describe('Valid forward transitions (happy path)', () => {
        const happyPath: [RideStatusValue, RideStatusValue, string][] = [
            ['REQUESTED', 'MATCHED', 'matchedAt'],
            ['MATCHED', 'DRIVER_ACCEPTED', 'acceptedAt'],
            ['DRIVER_ACCEPTED', 'DRIVER_ARRIVED', 'arrivedAt'],
            ['DRIVER_ARRIVED', 'IN_PROGRESS', 'startedAt'],
            ['IN_PROGRESS', 'COMPLETED', 'completedAt'],
        ];

        it.each(happyPath)(
            '%s → %s should set %s',
            (from, to, expectedTimestamp) => {
                const transition = getTransition(from, to);
                expect(transition).not.toBeNull();
                expect(transition!.timestampField).toBe(expectedTimestamp);
            },
        );
    });

    // ── Cancel from every non-terminal state ────────────────────────

    describe('Cancel transitions', () => {
        const cancellableStates: RideStatusValue[] = [
            'REQUESTED',
            'MATCHED',
            'DRIVER_ACCEPTED',
            'DRIVER_ARRIVED',
            'IN_PROGRESS',
        ];

        it.each(cancellableStates)(
            '%s → CANCELLED should be valid',
            (from) => {
                const transition = getTransition(from, 'CANCELLED');
                expect(transition).not.toBeNull();
                expect(transition!.timestampField).toBe('cancelledAt');
            },
        );
    });

    // ── Invalid transitions ─────────────────────────────────────────

    describe('Invalid transitions', () => {
        const invalidPairs: [RideStatusValue, RideStatusValue][] = [
            ['REQUESTED', 'DRIVER_ACCEPTED'],   // skip MATCHED
            ['REQUESTED', 'IN_PROGRESS'],        // skip multiple
            ['MATCHED', 'COMPLETED'],            // skip to end
            ['MATCHED', 'IN_PROGRESS'],          // skip multiple
            ['DRIVER_ACCEPTED', 'COMPLETED'],    // skip to end
            ['DRIVER_ARRIVED', 'COMPLETED'],     // skip to end
            ['COMPLETED', 'IN_PROGRESS'],        // backwards from terminal
            ['COMPLETED', 'REQUESTED'],          // backwards from terminal
            ['CANCELLED', 'REQUESTED'],          // backwards from terminal
            ['CANCELLED', 'MATCHED'],            // backwards from terminal
        ];

        it.each(invalidPairs)(
            '%s → %s should return null',
            (from, to) => {
                expect(getTransition(from, to)).toBeNull();
            },
        );
    });

    // ── Terminal states ─────────────────────────────────────────────

    describe('Terminal states', () => {
        it('COMPLETED is terminal', () => {
            expect(isTerminal('COMPLETED')).toBe(true);
            expect(getValidNextStatuses('COMPLETED')).toEqual([]);
        });

        it('CANCELLED is terminal', () => {
            expect(isTerminal('CANCELLED')).toBe(true);
            expect(getValidNextStatuses('CANCELLED')).toEqual([]);
        });

        const nonTerminal: RideStatusValue[] = [
            'REQUESTED',
            'MATCHED',
            'DRIVER_ACCEPTED',
            'DRIVER_ARRIVED',
            'IN_PROGRESS',
        ];

        it.each(nonTerminal)('%s is NOT terminal', (status) => {
            expect(isTerminal(status)).toBe(false);
            expect(getValidNextStatuses(status).length).toBeGreaterThan(0);
        });
    });

    // ── getValidNextStatuses correctness ────────────────────────────

    describe('getValidNextStatuses', () => {
        it('REQUESTED → [MATCHED, CANCELLED]', () => {
            const next = getValidNextStatuses('REQUESTED');
            expect(next).toContain('MATCHED');
            expect(next).toContain('CANCELLED');
            expect(next).toHaveLength(2);
        });

        it('IN_PROGRESS → [COMPLETED, CANCELLED]', () => {
            const next = getValidNextStatuses('IN_PROGRESS');
            expect(next).toContain('COMPLETED');
            expect(next).toContain('CANCELLED');
            expect(next).toHaveLength(2);
        });
    });

    // ── Exhaustiveness check ────────────────────────────────────────

    describe('All statuses are covered', () => {
        const allStatuses: RideStatusValue[] = [
            'REQUESTED', 'MATCHED', 'DRIVER_ACCEPTED',
            'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED',
        ];

        it('VALID_TRANSITIONS has an entry for every status', () => {
            for (const status of allStatuses) {
                expect(VALID_TRANSITIONS).toHaveProperty(status);
            }
        });
    });
});
