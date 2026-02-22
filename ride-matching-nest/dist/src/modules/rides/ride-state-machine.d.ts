export type RideStatusValue = 'REQUESTED' | 'MATCHED' | 'DRIVER_ACCEPTED' | 'DRIVER_ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
interface TransitionMeta {
    timestampField: string;
    actor: 'system' | 'driver' | 'rider' | 'any';
}
export declare const VALID_TRANSITIONS: Record<RideStatusValue, Map<RideStatusValue, TransitionMeta>>;
export declare function getTransition(from: RideStatusValue, to: RideStatusValue): TransitionMeta | null;
export declare function getValidNextStatuses(from: RideStatusValue): RideStatusValue[];
export declare function isTerminal(status: RideStatusValue): boolean;
export {};
