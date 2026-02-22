/**
 * In-memory sliding window rate limiter.
 *
 * - Key: driverId
 * - Window: 1 minute
 * - Limit: 60 pings
 *
 * Simple implementation using array of timestamps.
 * Production usage would use Redis.
 */
import { Injectable } from '@nestjs/common';

@Injectable()
export class WsRateLimiter {
    private readonly limits = new Map<string, number[]>();
    private readonly WINDOW_MS = 60_000;
    private readonly MAX_PINGS = 60;

    check(key: string): boolean {
        const now = Date.now();
        const timestamps = this.limits.get(key) || [];

        // Prune old timestamps
        const windowStart = now - this.WINDOW_MS;
        const validTimestamps = timestamps.filter(t => t > windowStart);

        if (validTimestamps.length >= this.MAX_PINGS) {
            // Update map with cleaned timestamps to prevent memory leak
            this.limits.set(key, validTimestamps);
            return false;
        }

        validTimestamps.push(now);
        this.limits.set(key, validTimestamps);
        return true;
    }

    cleanup() {
        // Periodically clear empty/old entries
        // (Implementation omitted for brevity, but good for long-running process)
    }
}
