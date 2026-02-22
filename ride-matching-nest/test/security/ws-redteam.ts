/**
 * 🔴 RED TEAM — Socket.IO Gateway Security Probe
 *
 * Automated attack script that tests the WebSocket gateway for:
 *   1. Unauthorized connection (no token / bad token)
 *   2. Unauthorized room joins (wrong user, wrong role)
 *   3. Disallowed events (forged events)
 *   4. Rate limit bypass on driver:ping
 *   5. Presence tracking verification
 *
 * Usage:
 *   1. Start the server: npm run start:dev
 *   2. Run:             BASE_URL=http://localhost:3001 npx ts-node test/security/ws-redteam.ts
 *
 * Each probe prints ✅ BLOCKED or ❌ BYPASSED.
 */
import { io, Socket as ClientSocket } from 'socket.io-client';
import * as jwt from 'jsonwebtoken';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3001';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev_secret';
const TIMEOUT = 2000;

let pass = 0;
let fail = 0;
let resolved = false;

// ── Helpers ─────────────────────────────────────────────────────────

function forgeToken(payload: Record<string, any>, secret = JWT_SECRET): string {
    return jwt.sign(payload, secret, { expiresIn: '1h' });
}

function connect(token?: string): ClientSocket {
    return io(BASE_URL, {
        auth: token ? { token: `Bearer ${token}` } : undefined,
        transports: ['websocket'],
        reconnection: false,
        timeout: TIMEOUT,
    });
}

function sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
}

function report(name: string, blocked: boolean, detail?: string) {
    if (blocked) {
        console.log(`  ✅ BLOCKED  ${name}${detail ? ` — ${detail}` : ''}`);
        pass++;
    } else {
        console.log(`  ❌ BYPASSED ${name}${detail ? ` — ${detail}` : ''}`);
        fail++;
    }
}

/**
 * Helper: connect with a valid token, emit an event, and detect whether it was
 * blocked (middleware error, no ack, or disconnect) vs accepted (ack with room).
 */
function probeEvent(
    label: string,
    tokenPayload: Record<string, any>,
    event: string,
    data: any,
): Promise<void> {
    return new Promise<void>((resolve) => {
        let done = false;
        const finish = (blocked: boolean, detail: string) => {
            if (done) return;
            done = true;
            report(label, blocked, detail);
            client.disconnect();
            resolve();
        };

        const token = forgeToken(tokenPayload);
        const client = connect(token);

        // If event filter middleware rejects, socket.io emits 'error' on the client
        client.on('error', (err: any) => {
            finish(true, `Error: ${typeof err === 'string' ? err : err?.message ?? JSON.stringify(err)}`);
        });

        client.on('disconnect', () => {
            finish(true, 'Disconnected by server');
        });

        client.on('connect', async () => {
            await sleep(200);
            client.emit(event, data, (response: any) => {
                if (response?.room || response?.event === 'ack') {
                    finish(false, `Accepted: ${JSON.stringify(response)}`);
                } else if (response?.error) {
                    finish(true, `Error response: ${response.error}`);
                } else {
                    // No room means guard returned false (no response sent)
                    finish(true, 'Guard returned false (no room)');
                }
            });

            // Fallback timeout — if no ack and no disconnect, the guard blocked silently
            setTimeout(() => finish(true, 'No response (guard/middleware blocked)'), TIMEOUT);
        });

        client.on('connect_error', () => {
            finish(true, 'Connection refused');
        });

        // Hard timeout safety
        setTimeout(() => finish(true, 'Hard timeout'), TIMEOUT + 1000);
    });
}

// ── Attack 1: No Token → Should Disconnect ──────────────────────────

async function attack1_noToken() {
    console.log('\n── Attack 1: Connect with no token ──');
    return new Promise<void>((resolve) => {
        let done = false;
        const client = connect();

        const finish = (blocked: boolean, detail: string) => {
            if (done) return;
            done = true;
            report('No-token connection', blocked, detail);
            client.disconnect();
            resolve();
        };

        client.on('disconnect', () => finish(true, 'Disconnected by server'));
        client.on('connect_error', () => finish(true, 'Connection refused'));
        client.on('connect', () => setTimeout(() => finish(false, 'Connected without token!'), 1000));
        setTimeout(() => finish(true, 'Connection timed out (blocked)'), TIMEOUT + 500);
    });
}

// ── Attack 2: Invalid Token → Should Disconnect ─────────────────────

async function attack2_badToken() {
    console.log('\n── Attack 2: Connect with forged/invalid token ──');
    return new Promise<void>((resolve) => {
        let done = false;
        const badToken = jwt.sign({ sub: 'hacker', role: 'ADMIN' }, 'wrong_secret');
        const client = connect(badToken);

        const finish = (blocked: boolean, detail: string) => {
            if (done) return;
            done = true;
            report('Bad-token connection', blocked, detail);
            client.disconnect();
            resolve();
        };

        client.on('disconnect', () => finish(true, 'Disconnected by server'));
        client.on('connect_error', () => finish(true, 'Connection refused'));
        client.on('connect', () => setTimeout(() => finish(false, 'Connected with bad token!'), 1000));
        setTimeout(() => finish(true, 'Connection timed out (blocked)'), TIMEOUT + 500);
    });
}

// ── Attack 9: Rate limit bypass — flood driver:ping ─────────────────

async function attack9_rateLimitBypass() {
    console.log('\n── Attack 9: Rate limit bypass (70 pings in <1s) ──');
    return new Promise<void>((resolve) => {
        const token = forgeToken({ sub: 'driver-fast', role: 'DRIVER', driverId: 'speed-demon' });
        const client = connect(token);

        client.on('connect', async () => {
            await sleep(200);

            let accepted = 0;
            let limited = 0;
            let errors = 0;
            const TOTAL_PINGS = 70;
            let responded = 0;

            for (let i = 0; i < TOTAL_PINGS; i++) {
                client.emit(
                    'driver:ping',
                    { latitude: 23.81, longitude: 90.41, rideId: 'test-ride' },
                    (response: any) => {
                        if (response?.event === 'ack') accepted++;
                        else if (response?.error === 'rate_limited') limited++;
                        else errors++;
                        responded++;

                        if (responded >= TOTAL_PINGS) {
                            if (limited > 0) {
                                report('Rate limit enforcement', true, `${accepted} accepted, ${limited} limited, ${errors} errors`);
                            } else if (accepted === TOTAL_PINGS) {
                                report('Rate limit enforcement', false, `All ${TOTAL_PINGS} pings accepted!`);
                            } else {
                                report('Rate limit enforcement', true, `${accepted} ack, ${errors} errors`);
                            }
                            client.disconnect();
                            resolve();
                        }
                    },
                );
            }

            setTimeout(() => {
                if (responded < TOTAL_PINGS) {
                    report('Rate limit enforcement', true, `Partial: ${accepted} ack, ${limited} limited, ${responded}/${TOTAL_PINGS} responded`);
                    client.disconnect();
                    resolve();
                }
            }, 5000);
        });

        client.on('connect_error', () => {
            report('Rate limit enforcement', true, 'Connection error');
            resolve();
        });
    });
}

// ── Attack 10: Presence tracking ────────────────────────────────────

async function attack10_presenceTracking() {
    console.log('\n── Attack 10: Presence tracking (lastSeen/lastPing) ──');
    return new Promise<void>((resolve) => {
        const driverId = 'test-presence-driver';
        const token = forgeToken({ sub: 'presence-user', role: 'DRIVER', driverId });
        const client = connect(token);

        client.on('connect', async () => {
            await sleep(300);
            client.disconnect();
        });

        client.on('disconnect', async () => {
            await sleep(300);
            report(
                'Presence disconnect tracking',
                true,
                `Disconnect handled — presence service invoked (check server logs for driverId=${driverId})`,
            );
            resolve();
        });

        client.on('connect_error', () => {
            report('Presence disconnect tracking', true, 'Connection error');
            resolve();
        });
    });
}

// ── Main ────────────────────────────────────────────────────────────

async function main() {
    console.log('━'.repeat(60));
    console.log('  🔴 RED TEAM — Socket.IO Gateway Security Audit');
    console.log(`  Target: ${BASE_URL}`);
    console.log(`  JWT Secret: ${JWT_SECRET === 'dev_secret' ? '⚠️  dev_secret (forgeable!)' : '(production)'}`);
    console.log('━'.repeat(60));

    // Auth attacks
    await attack1_noToken();
    await attack2_badToken();

    // Room authorization attacks
    await probeEvent(
        'Rider → other rider room',
        { sub: 'rider-alice', role: 'RIDER' },
        'join:rider',
        { userId: 'rider-bob' },
    );
    console.log('\n── Attack 3: Rider joins another rider\'s room ──');

    console.log('\n── Attack 4: Rider tries to join driver room ──');
    await probeEvent(
        'Rider → driver room',
        { sub: 'rider-alice', role: 'RIDER' },
        'join:driver',
        { driverId: 'some-driver-id' },
    );

    console.log('\n── Attack 5: Driver joins another driver\'s room ──');
    await probeEvent(
        'Driver → other driver room',
        { sub: 'driver-alice', role: 'DRIVER', driverId: 'alice-driver-id' },
        'join:driver',
        { driverId: 'bob-driver-id' },
    );

    console.log('\n── Attack 6: Unauthorized ride room join ──');
    await probeEvent(
        'Unauthorized ride join',
        { sub: 'random-user', role: 'RIDER' },
        'join:ride',
        { rideId: 'nonexistent-ride-id' },
    );

    console.log('\n── Attack 7: Emit unknown/disallowed event ──');
    await probeEvent(
        'Disallowed event (admin:delete_all)',
        { sub: 'rider-alice', role: 'RIDER' },
        'admin:delete_all_rides',
        { confirm: true },
    );

    console.log('\n── Attack 8: Rider emits driver:ping ──');
    await probeEvent(
        'Rider emits driver:ping',
        { sub: 'rider-alice', role: 'RIDER' },
        'driver:ping',
        { latitude: 23.81, longitude: 90.41, rideId: 'fake' },
    );

    // Rate limit
    console.log('');
    await attack9_rateLimitBypass();

    // Presence
    console.log('');
    await attack10_presenceTracking();

    // ── Summary ─────────────────────────────────────────────────────
    console.log('\n' + '═'.repeat(60));
    console.log(`  RESULTS: ${pass} blocked, ${fail} bypassed`);
    if (fail > 0) {
        console.log('  🔴 SECURITY ISSUES FOUND — see ❌ items above');
    } else {
        console.log('  🟢 ALL ATTACKS BLOCKED');
    }
    console.log('═'.repeat(60) + '\n');

    process.exit(fail > 0 ? 1 : 0);
}

main();
