"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VALID_TRANSITIONS = void 0;
exports.getTransition = getTransition;
exports.getValidNextStatuses = getValidNextStatuses;
exports.isTerminal = isTerminal;
exports.VALID_TRANSITIONS = {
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
    COMPLETED: new Map(),
    CANCELLED: new Map(),
};
function getTransition(from, to) {
    return exports.VALID_TRANSITIONS[from]?.get(to) ?? null;
}
function getValidNextStatuses(from) {
    return Array.from(exports.VALID_TRANSITIONS[from]?.keys() ?? []);
}
function isTerminal(status) {
    return (exports.VALID_TRANSITIONS[status]?.size ?? 0) === 0;
}
//# sourceMappingURL=ride-state-machine.js.map