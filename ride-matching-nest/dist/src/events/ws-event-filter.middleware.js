"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wsEventFilter = wsEventFilter;
const ALLOWED_EVENTS = new Set(['join:rider', 'join:driver', 'join:ride', 'driver:ping']);
function wsEventFilter(socket, packet, next) {
    const [event] = packet;
    if (!ALLOWED_EVENTS.has(event)) {
        socket.disconnect(true);
        return next(new Error('Forbidden event'));
    }
    const user = socket.data.user;
    if (!user) {
        return next(new Error('Unauthorized'));
    }
    if (event === 'driver:ping' && user.role !== 'DRIVER') {
        return next(new Error('Only drivers can ping location'));
    }
    if (event === 'join:driver' && user.role !== 'DRIVER') {
        return next(new Error('Only drivers can join driver room'));
    }
    next();
}
//# sourceMappingURL=ws-event-filter.middleware.js.map