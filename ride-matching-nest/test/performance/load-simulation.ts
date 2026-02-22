/**
 * Load Simulation — 500 RPS for 120 seconds
 *
 * Fires sustained concurrent ride requests against a running NestJS server,
 * then prints a rich performance report with percentile latencies,
 * match rates, and post-run DB validation.
 *
 * Prerequisites:
 *   1. Seed drivers:  npx ts-node test/performance/seed-10k-drivers.ts
 *   2. Start server:  npm run start:dev
 *   3. Run:           npx ts-node test/performance/load-simulation.ts
 */
import { randomUUID } from 'crypto';

// ── Configuration ───────────────────────────────────────────────────

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const RIDE_URL = `${BASE_URL}/rides`;
const METRICS_URL = `${BASE_URL}/metrics`;

const TARGET_RPS = 500;
const DURATION_SEC = 120;
const BATCH_INTERVAL_MS = 100; // fire a batch every 100ms
const BATCH_SIZE = Math.ceil(TARGET_RPS / (1000 / BATCH_INTERVAL_MS)); // 50 per batch

const DHAKA_LAT = 23.8103;
const DHAKA_LNG = 90.4125;
const JITTER_DEG = 0.05; // ~5 km spread for pickup locations

// ── Stats ───────────────────────────────────────────────────────────

interface Stats {
    total: number;
    matched: number;
    noMatch: number;
    conflict: number;
    httpErrors: number;
    networkErrors: number;
    latencies: number[];
}

const stats: Stats = {
    total: 0,
    matched: 0,
    noMatch: 0,
    conflict: 0,
    httpErrors: 0,
    networkErrors: 0,
    latencies: [],
};

// ── Request ─────────────────────────────────────────────────────────

async function requestRide(): Promise<void> {
    const start = Date.now();
    try {
        const riderId = randomUUID(); // unique per request to avoid ConflictException
        const lat = DHAKA_LAT + (Math.random() - 0.5) * JITTER_DEG * 2;
        const lng = DHAKA_LNG + (Math.random() - 0.5) * JITTER_DEG * 2;

        const res = await fetch(RIDE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ riderId, pickupLat: lat, pickupLng: lng }),
        });

        if (res.status === 201) {
            const body = await res.json() as any;
            if (body.status === 'MATCHED') {
                stats.matched++;
            } else {
                stats.noMatch++;
            }
        } else if (res.status === 409) {
            stats.conflict++;
        } else {
            stats.httpErrors++;
        }
    } catch {
        stats.networkErrors++;
    } finally {
        stats.latencies.push(Date.now() - start);
        stats.total++;
    }
}

// ── Percentile helper ───────────────────────────────────────────────

function percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, idx)];
}

// ── Progress bar ────────────────────────────────────────────────────

function progressBar(elapsed: number, total: number): string {
    const pct = Math.min(1, elapsed / total);
    const filled = Math.round(pct * 30);
    const bar = '█'.repeat(filled) + '░'.repeat(30 - filled);
    return `[${bar}] ${(pct * 100).toFixed(0)}%`;
}

// ── Post-run validation ─────────────────────────────────────────────

async function runValidation(): Promise<string[]> {
    const lines: string[] = [];
    try {
        const pgMod = await import('pg');
        const Pool = pgMod.Pool ?? (pgMod as any).default?.Pool;
        const DATABASE_URL = process.env.DATABASE_URL
            ?? 'postgresql://mobashirsifat:@localhost:5432/ride_matching?schema=public';
        const pool = new Pool({ connectionString: DATABASE_URL });

        // 1. Duplicate driver assignments
        const dupResult = await pool.query(`
            SELECT "driverId", COUNT(*) AS cnt
            FROM "Ride"
            WHERE status NOT IN ('CANCELLED', 'COMPLETED')
              AND "driverId" IS NOT NULL
            GROUP BY "driverId"
            HAVING COUNT(*) > 1
        `);
        if (dupResult.rows.length === 0) {
            lines.push('  ✅ No duplicate driver assignments');
        } else {
            lines.push(`  ❌ ${dupResult.rows.length} drivers assigned to multiple active rides!`);
            dupResult.rows.slice(0, 5).forEach((r: any) => {
                lines.push(`     driver=${r.driverId} count=${r.cnt}`);
            });
        }

        // 2. Rides by status
        const statusResult = await pool.query(`
            SELECT status, COUNT(*) AS cnt
            FROM "Ride"
            GROUP BY status
            ORDER BY cnt DESC
        `);
        lines.push('');
        lines.push('  Rides by status:');
        statusResult.rows.forEach((r: any) => {
            lines.push(`    ${r.status.padEnd(18)} ${String(r.cnt).padStart(8)}`);
        });

        // 3. Available vs unavailable drivers
        const driverResult = await pool.query(`
            SELECT "isAvailable", COUNT(*) AS cnt
            FROM "Driver"
            GROUP BY "isAvailable"
        `);
        lines.push('');
        lines.push('  Drivers:');
        driverResult.rows.forEach((r: any) => {
            const label = r.isAvailable ? 'Available' : 'Unavailable';
            lines.push(`    ${label.padEnd(18)} ${String(r.cnt).padStart(8)}`);
        });

        await pool.end();
    } catch (err: any) {
        lines.push(`  ⚠️  Validation skipped: ${err.message}`);
    }
    return lines;
}

// ── Prometheus metrics snapshot ─────────────────────────────────────

async function fetchPrometheusSnapshot(): Promise<string[]> {
    const lines: string[] = [];
    try {
        const res = await fetch(METRICS_URL);
        if (res.ok) {
            const text = await res.text();
            const interesting = text.split('\n').filter(
                (l) =>
                    l.startsWith('match_') ||
                    l.startsWith('active_rides') ||
                    l.startsWith('http_request_duration_seconds'),
            );
            if (interesting.length > 0) {
                lines.push('');
                lines.push('  Prometheus metrics (snapshot):');
                interesting.slice(0, 15).forEach((l) => lines.push(`    ${l}`));
                if (interesting.length > 15) {
                    lines.push(`    ... and ${interesting.length - 15} more`);
                }
            }
        }
    } catch {
        lines.push('  ⚠️  Could not fetch /metrics');
    }
    return lines;
}

// ── Main ────────────────────────────────────────────────────────────

async function run() {
    const totalRequests = TARGET_RPS * DURATION_SEC;

    console.log(`\n${'━'.repeat(60)}`);
    console.log(`  🚀 Load Test: ${TARGET_RPS} RPS × ${DURATION_SEC}s = ${totalRequests.toLocaleString()} requests`);
    console.log(`  Target: ${RIDE_URL}`);
    console.log(`  Batch: ${BATCH_SIZE} every ${BATCH_INTERVAL_MS}ms`);
    console.log(`${'━'.repeat(60)}\n`);

    const start = Date.now();
    let batchesSent = 0;
    const maxBatches = Math.ceil(totalRequests / BATCH_SIZE);

    const interval = setInterval(() => {
        if (batchesSent >= maxBatches) {
            clearInterval(interval);
            return;
        }

        const batch: Promise<void>[] = [];
        const remaining = totalRequests - stats.total;
        const batchCount = Math.min(BATCH_SIZE, remaining);

        for (let j = 0; j < batchCount; j++) {
            batch.push(requestRide());
        }

        batchesSent++;

        const elapsed = (Date.now() - start) / 1000;
        const currentRps = stats.total / Math.max(elapsed, 0.1);
        process.stdout.write(
            `\r  ${progressBar(elapsed, DURATION_SEC)}  ${stats.total.toLocaleString()} reqs  ${currentRps.toFixed(0)} RPS`,
        );
    }, BATCH_INTERVAL_MS);

    // Wait for all batches to be dispatched
    await new Promise<void>((resolve) => {
        const check = setInterval(() => {
            if (batchesSent >= maxBatches) {
                clearInterval(check);
                resolve();
            }
        }, 200);
    });

    // Wait for in-flight requests to settle
    await new Promise((r) => setTimeout(r, 3000));

    const durationSec = (Date.now() - start) / 1000;
    const actualRps = stats.total / durationSec;

    // ── Sort latencies ──────────────────────────────────────────
    stats.latencies.sort((a, b) => a - b);
    const p50 = percentile(stats.latencies, 0.5);
    const p90 = percentile(stats.latencies, 0.9);
    const p95 = percentile(stats.latencies, 0.95);
    const p99 = percentile(stats.latencies, 0.99);
    const max = stats.latencies[stats.latencies.length - 1] ?? 0;
    const min = stats.latencies[0] ?? 0;
    const avg = stats.latencies.reduce((a, b) => a + b, 0) / stats.latencies.length || 0;

    const successRate = ((stats.matched + stats.noMatch) / stats.total * 100).toFixed(1);
    const errorRate = ((stats.httpErrors + stats.networkErrors) / stats.total * 100).toFixed(1);
    const matchRate = (stats.matched / stats.total * 100).toFixed(1);

    // ── Report ──────────────────────────────────────────────────
    console.log(`\n\n${'═'.repeat(60)}`);
    console.log(`  📊  PERFORMANCE REPORT`);
    console.log(`${'═'.repeat(60)}\n`);

    console.log(`  Duration         ${durationSec.toFixed(1)}s`);
    console.log(`  Total Requests   ${stats.total.toLocaleString()}`);
    console.log(`  Actual RPS       ${actualRps.toFixed(0)}\n`);

    console.log(`  ── Results ──────────────────────────────────`);
    console.log(`  Matched          ${stats.matched.toLocaleString().padStart(8)}   (${matchRate}%)`);
    console.log(`  No Match         ${stats.noMatch.toLocaleString().padStart(8)}`);
    console.log(`  Conflict (409)   ${stats.conflict.toLocaleString().padStart(8)}`);
    console.log(`  HTTP Errors      ${stats.httpErrors.toLocaleString().padStart(8)}`);
    console.log(`  Network Errors   ${stats.networkErrors.toLocaleString().padStart(8)}`);
    console.log(`  Success Rate     ${successRate}%`);
    console.log(`  Error Rate       ${errorRate}%\n`);

    console.log(`  ── Latency (ms) ────────────────────────────`);
    console.log(`  min              ${min.toLocaleString().padStart(8)}`);
    console.log(`  avg              ${avg.toFixed(0).padStart(8)}`);
    console.log(`  p50              ${p50.toLocaleString().padStart(8)}`);
    console.log(`  p90              ${p90.toLocaleString().padStart(8)}`);
    console.log(`  p95              ${p95.toLocaleString().padStart(8)}`);
    console.log(`  p99              ${p99.toLocaleString().padStart(8)}`);
    console.log(`  max              ${max.toLocaleString().padStart(8)}\n`);

    // ── Post-run validation ─────────────────────────────────────
    console.log(`  ── DB Validation ───────────────────────────`);
    const validation = await runValidation();
    validation.forEach((l) => console.log(l));

    // ── Prometheus ──────────────────────────────────────────────
    const promLines = await fetchPrometheusSnapshot();
    promLines.forEach((l) => console.log(l));

    console.log(`\n${'═'.repeat(60)}\n`);
}

run().catch((err) => {
    console.error('❌ Load test failed:', err.message);
    process.exit(1);
});
