export declare class WsRateLimiter {
    private readonly limits;
    private readonly WINDOW_MS;
    private readonly MAX_PINGS;
    check(key: string): boolean;
    cleanup(): void;
}
