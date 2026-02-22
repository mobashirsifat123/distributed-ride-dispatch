/**
 * Ride Lifecycle State Machine
 *
 * Defines which transitions are valid and which timestamp to set for each.
 *
 *   REQUESTED ──→ MATCHED ──→ DRIVER_ACCEPTED ──→ DRIVER_ARRIVED ──→ IN_PROGRESS ──→ COMPLETED
 *       │             │              │                    │                │
 *       └─────────────┴──────────────┴────────────────────┴────────────────┘
 *                                  CANCELLED
 */

// ─── Transition Map ─────────────────────────────────────────────────

export type RideStatusValue =
    | 'REQUESTED'
    | 'MATCHED'
    | 'DRIVER_ACCEPTED'
    | 'DRIVER_ARRIVED'
    | 'IN_PROGRESS'
    | 'COMPLETED'
    | 'CANCELLED';

interface TransitionMeta {
    /** The Prisma timestamp field to set when this transition fires */
    timestampField: string;
    /** Who is allowed to trigger this transition */
    actor: 'system' | 'driver' | 'rider' | 'any';
}

/**
 * VALID_TRANSITIONS[fromStatus] = Map of valid target statuses.
 *
 * Any transition NOT in this map is rejected with 400.
 */
export const VALID_TRANSITIONS: Record<
    RideStatusValue,
    Map<RideStatusValue, TransitionMeta>
> = {
    REQUESTED: new Map([
        ['MATCHED', { timestampField: 'matchedAt', actor: 'system' }],
        ['CANCELLED', { timestampField: 'cancelledAt', actor: 'rider' }],
    ]),

    MATCHED: new Map([
        ['DRIVER_ACCEPTED', { timestampField: 'acceptedAt', actor: 'driver' }],
        ['CANCELLED', { timestampField: 'cancelledAt', actor: 'any' }],
    ]),

    DRIVER_ACCEPTED: new Map([
        ['DRIVER_ARRIVED', { timestampField: 'arrivedAt', actor: 'driver' }],
        ['CANCELLED', { timestampField: 'cancelledAt', actor: 'any' }],
    ]),

    DRIVER_ARRIVED: new Map([
        ['IN_PROGRESS', { timestampField: 'startedAt', actor: 'driver' }],
        ['CANCELLED', { timestampField: 'cancelledAt', actor: 'any' }],
    ]),

    IN_PROGRESS: new Map([
        ['COMPLETED', { timestampField: 'completedAt', actor: 'driver' }],
        ['CANCELLED', { timestampField: 'cancelledAt', actor: 'any' }],
    ]),

    // Terminal states — no outgoing transitions
    COMPLETED: new Map(),
    CANCELLED: new Map(),
};

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Check if a transition is valid and return its metadata.
 * Returns null if the transition is not allowed.
 */
export function getTransition(
    from: RideStatusValue,
    to: RideStatusValue,
): TransitionMeta | null {
    return VALID_TRANSITIONS[from]?.get(to) ?? null;
}

/**
 * Get all valid next statuses from the current status.
 */
export function getValidNextStatuses(from: RideStatusValue): RideStatusValue[] {
    return Array.from(VALID_TRANSITIONS[from]?.keys() ?? []);
}

/**
 * Check if a status is terminal (no further transitions possible).
 */
export function isTerminal(status: RideStatusValue): boolean {
    return (VALID_TRANSITIONS[status]?.size ?? 0) === 0;
}
