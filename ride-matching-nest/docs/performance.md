# Performance Testing

## Quick Start

```bash
# 1. Seed 10,000 drivers
npm run perf:seed

# 2. Start the server
npm run start:dev

# 3. Run load test (500 RPS × 120s = 60,000 requests)
npm run perf:load
```

## Scripts

| Script | Description |
|---|---|
| `npm run perf:seed` | Seed 10k drivers with PostGIS locations around Dhaka |
| `npm run perf:load` | Run 500 RPS for 120s, print full performance report |

## Report Output

The load simulation produces a rich report:

```
═══════════════════════════════════════════════════════════
  📊  PERFORMANCE REPORT
═══════════════════════════════════════════════════════════

  Duration         120.0s
  Total Requests   60,000
  Actual RPS       500

  ── Results ──────────────────────────────────
  Matched              8,742   (14.6%)
  No Match            51,258
  Conflict (409)           0
  HTTP Errors              0
  Network Errors           0
  Success Rate       100.0%
  Error Rate           0.0%

  ── Latency (ms) ────────────────────────────
  min                    3
  avg                   12
  p50                    8
  p90                   22
  p95                   35
  p99                   78
  max                  245

  ── DB Validation ───────────────────────────
  ✅ No duplicate driver assignments

  Rides by status:
    MATCHED            8,742
    REQUESTED         51,258

  Drivers:
    Available          1,258
    Unavailable        8,742
```

## Post-Run Validation Queries

The load simulation runs these automatically. You can also run them manually:

```sql
-- 1. Detect duplicate driver assignments (should return 0 rows)
SELECT "driverId", COUNT(*) AS cnt
FROM "Ride"
WHERE status NOT IN ('CANCELLED', 'COMPLETED')
  AND "driverId" IS NOT NULL
GROUP BY "driverId"
HAVING COUNT(*) > 1;

-- 2. Count rides by status
SELECT status, COUNT(*) FROM "Ride" GROUP BY status ORDER BY count DESC;

-- 3. Check driver availability
SELECT "isAvailable", COUNT(*) FROM "Driver" GROUP BY "isAvailable";

-- 4. Find drivers with >1 active ride (should return 0)
SELECT d.id, COUNT(r.id)
FROM "Driver" d
JOIN "Ride" r ON r."driverId" = d."userId"
WHERE r.status NOT IN ('CANCELLED', 'COMPLETED')
GROUP BY d.id
HAVING COUNT(r.id) > 1;
```

## Prometheus Metrics

The server exposes metrics at `GET /metrics`. During and after the load test:

### Key Metrics

| Metric | Type | What it Tells You |
|---|---|---|
| `match_attempts_total` | Counter | Total match attempts, labeled `{result="success\|fail", radius_step}` |
| `match_latency_ms` | Histogram | Server-side match latency (buckets: 10, 50, 100, 250, 500, 1000, 2500ms) |
| `active_rides` | Gauge | Current active rides by `{status}` |
| `http_request_duration_seconds` | Histogram | Full HTTP request latency including network |

### How to Use

```bash
# Scrape metrics after the load test
curl -s http://localhost:3000/metrics | grep match_

# Expected output:
# match_attempts_total{result="success",radius_step="1"} 8742
# match_attempts_total{result="fail",radius_step="5"} 51258
# match_latency_ms_bucket{le="10"} 6500
# match_latency_ms_bucket{le="50"} 8200
# match_latency_ms_bucket{le="100"} 8700
# match_latency_ms_sum 95000
# match_latency_ms_count 60000
```

### Cross-Referencing

1. **`match_latency_ms_count`** should equal the report's `Total Requests`
2. **`match_attempts_total{result="success"}`** should equal the report's `Matched` count
3. **`active_rides{status="MATCHED"}`** should equal the DB validation's `MATCHED` count

### Grafana Dashboard (Optional)

If you have Grafana + Prometheus:

```promql
# Match success rate over time (5m window)
rate(match_attempts_total{result="success"}[5m])
  /
rate(match_attempts_total[5m])

# p99 match latency
histogram_quantile(0.99, rate(match_latency_ms_bucket[5m]))

# Current active rides
active_rides
```
