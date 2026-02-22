"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sdk = void 0;
const sdk_node_1 = require("@opentelemetry/sdk-node");
const auto_instrumentations_node_1 = require("@opentelemetry/auto-instrumentations-node");
const exporter_trace_otlp_http_1 = require("@opentelemetry/exporter-trace-otlp-http");
const resources_1 = require("@opentelemetry/resources");
const semantic_conventions_1 = require("@opentelemetry/semantic-conventions");
const env_validation_1 = require("../config/env.validation");
const env = (0, env_validation_1.env)();
const enabled = env.OTEL_TRACING_ENABLED !== false;
let sdk;
if (enabled) {
    const exporter = new exporter_trace_otlp_http_1.OTLPTraceExporter({
        url: env.OTEL_EXPORTER_OTLP_ENDPOINT + '/v1/traces',
    });
    exports.sdk = sdk = new sdk_node_1.NodeSDK({
        resource: (0, resources_1.resourceFromAttributes)({
            [semantic_conventions_1.ATTR_SERVICE_NAME]: env.OTEL_SERVICE_NAME,
        }),
        traceExporter: exporter,
        instrumentations: [
            (0, auto_instrumentations_node_1.getNodeAutoInstrumentations)({
                '@opentelemetry/instrumentation-fs': { enabled: false },
                '@opentelemetry/instrumentation-http': { enabled: true },
                '@opentelemetry/instrumentation-express': { enabled: false },
                '@opentelemetry/instrumentation-pg': { enabled: true },
            }),
        ],
    });
    sdk.start();
    const shutdown = async () => {
        try {
            await sdk?.shutdown();
        }
        catch (err) {
            console.error('OTel SDK shutdown error:', err);
        }
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
    console.log(`🔭 OpenTelemetry tracing enabled → ${env.OTEL_EXPORTER_OTLP_ENDPOINT}`);
}
else {
    console.log('🔭 OpenTelemetry tracing disabled (OTEL_TRACING_ENABLED=false)');
}
//# sourceMappingURL=tracing.js.map