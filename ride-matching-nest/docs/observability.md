# Observability Guide

## Metrics (Prometheus)

All metrics are exposed at `GET /metrics` in Prometheus exposition format.

### Available Metrics

| Metric | Type | Labels | Description |
|---|---|---|---|
| `match_attempts_total` | Counter | `result`, `radius_step` | Total match attempts (success/fail, which radius step) |
| `match_latency_ms` | Histogram | — | End-to-end match duration in ms |
| `active_rides` | Gauge | `status` | Currently active rides by status |
| `ws_connected_clients` | Gauge | `role` | Connected WebSocket clients (rider/driver) |
| `http_request_duration_seconds` | Histogram | `method`, `route`, `status_code` | HTTP request latency |

Default Node.js metrics (event loop lag, memory, GC) are also collected.

---

### PromQL Queries

#### Match success rate (last 5 min)
```promql
sum(rate(match_attempts_total{result="success"}[5m]))
/
sum(rate(match_attempts_total[5m]))
```

#### Match latency percentiles
```promql
# p50
histogram_quantile(0.50, rate(match_latency_ms_bucket[5m]))

# p95
histogram_quantile(0.95, rate(match_latency_ms_bucket[5m]))

# p99
histogram_quantile(0.99, rate(match_latency_ms_bucket[5m]))
```

#### Active rides by status
```promql
active_rides
```

#### HTTP request rate by route
```promql
sum by (route) (rate(http_request_duration_seconds_count[5m]))
```

#### HTTP p95 latency by route
```promql
histogram_quantile(0.95,
  sum by (route, le) (rate(http_request_duration_seconds_bucket[5m]))
)
```

#### WebSocket connected clients
```promql
ws_connected_clients
```

---

### Grafana Dashboard

Import the following JSON as a Grafana dashboard or use as a starting point:

```json
{
  "title": "Ride Matching Engine",
  "panels": [
    {
      "title": "Match Success Rate",
      "type": "stat",
      "targets": [{
        "expr": "sum(rate(match_attempts_total{result=\"success\"}[5m])) / sum(rate(match_attempts_total[5m]))",
        "legendFormat": "Success Rate"
      }],
      "fieldConfig": { "defaults": { "unit": "percentunit" } }
    },
    {
      "title": "Match Latency (p50 / p95 / p99)",
      "type": "timeseries",
      "targets": [
        { "expr": "histogram_quantile(0.50, rate(match_latency_ms_bucket[5m]))", "legendFormat": "p50" },
        { "expr": "histogram_quantile(0.95, rate(match_latency_ms_bucket[5m]))", "legendFormat": "p95" },
        { "expr": "histogram_quantile(0.99, rate(match_latency_ms_bucket[5m]))", "legendFormat": "p99" }
      ],
      "fieldConfig": { "defaults": { "unit": "ms" } }
    },
    {
      "title": "Active Rides by Status",
      "type": "bargauge",
      "targets": [{
        "expr": "active_rides",
        "legendFormat": "{{status}}"
      }]
    },
    {
      "title": "WebSocket Clients",
      "type": "stat",
      "targets": [{
        "expr": "ws_connected_clients",
        "legendFormat": "{{role}}"
      }]
    },
    {
      "title": "HTTP Request Rate",
      "type": "timeseries",
      "targets": [{
        "expr": "sum by (route) (rate(http_request_duration_seconds_count[5m]))",
        "legendFormat": "{{route}}"
      }],
      "fieldConfig": { "defaults": { "unit": "reqps" } }
    }
  ]
}
```

---

## Structured Logging

All logs are JSON with automatic `requestId` injection:

```json
{
  "level": "info",
  "time": 1708300000000,
  "requestId": "abc-123",
  "rideId": "ride-456",
  "driverId": "drv-789",
  "msg": "Ride matched: rider → driver (1200m)"
}
```

### Querying Logs

#### With jq (stdout)
```bash
# Filter by requestId
cat logs.json | jq 'select(.requestId == "abc-123")'

# All match failures
cat logs.json | jq 'select(.msg | contains("No driver"))'
```

#### With Loki (Grafana)
```logql
{app="ride-matching-api"} | json | rideId != "" | line_format "{{.msg}}"
```

---

## Request Correlation

Every HTTP response includes `x-request-id` header. Pass it from clients:

```bash
curl -H "x-request-id: my-trace-123" http://localhost:3001/rides/request
# Response header: x-request-id: my-trace-123
```

If no header is sent, a UUID is auto-generated.

---

## OpenTelemetry Tracing

Auto-instrumented spans for HTTP requests, Express middleware, and PostgreSQL queries.

### Configuration

| Env Variable | Default | Description |
|---|---|---|
| `OTEL_TRACING_ENABLED` | `true` | Set to `false` to disable |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | OTLP collector endpoint |
| `OTEL_SERVICE_NAME` | `ride-matching-api` | Service name in traces |

### Local Jaeger Setup

```bash
# Run Jaeger all-in-one (receives OTLP on 4318)
docker run -d --name jaeger \
  -p 16686:16686 \
  -p 4318:4318 \
  jaegertracing/jaeger:latest

# Start the app
npm run start:dev

# View traces at http://localhost:16686
```

---

## Local Prometheus + Grafana Stack

```bash
# prometheus.yml
cat > /tmp/prometheus.yml << 'EOF'
scrape_configs:
  - job_name: ride-matching
    scrape_interval: 5s
    static_configs:
      - targets: ['host.docker.internal:3001']
EOF

# Run Prometheus
docker run -d --name prometheus \
  -p 9090:9090 \
  -v /tmp/prometheus.yml:/etc/prometheus/prometheus.yml \
  prom/prometheus

# Run Grafana
docker run -d --name grafana \
  -p 3000:3000 \
  grafana/grafana

# Add Prometheus data source in Grafana → http://host.docker.internal:9090
```
