/**
 * WebSocket Event Filter Middleware
 *
 * Authorization + Validation:
 *  - Disconnects clients sending unknown events (whitelist).
 *  - Prevents RIDER role from sending driver:ping.
 *  - Prevents DRIVER role from sending rider-only events (if any).
 *
 * SECURITY FIX: This middleware is installed ONCE per socket via
 * socket.use() in handleConnection. It must NOT call socket.use()
 * again internally — that double-wraps and causes the first event
 * to bypass filtering.
 */
import { Socket } from 'socket.io';
import { WsUser } from './ws-auth.guard';

const ALLOWED_EVENTS = new Set(['join:rider', 'join:driver', 'join:ride', 'driver:ping']);

/**
 * Packet-level middleware function.
 *
 * Install with: socket.use((packet, next) => wsEventFilter(socket, packet, next))
 */
export function wsEventFilter(
    socket: Socket,
    packet: [string, ...any[]],
    next: (err?: Error) => void,
): void {
    const [event] = packet;

    // 1. Whitelist check — unknown events get disconnected
    if (!ALLOWED_EVENTS.has(event)) {
        socket.disconnect(true);
        return next(new Error('Forbidden event'));
    }

    // 2. Auth check (belt-and-suspenders — handleConnection should have set this)
    const user = socket.data.user as WsUser | undefined;
    if (!user) {
        return next(new Error('Unauthorized'));
    }

    // 3. Role-based filtering
    if (event === 'driver:ping' && user.role !== 'DRIVER') {
        return next(new Error('Only drivers can ping location'));
    }

    if (event === 'join:driver' && user.role !== 'DRIVER') {
        return next(new Error('Only drivers can join driver room'));
    }

    next();
}
