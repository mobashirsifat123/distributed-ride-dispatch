/**
 * OpenTelemetry Tracing Bootstrap
 *
 * This file MUST be imported at the very top of main.ts — before NestJS
 * or any other module loads — so that auto-instrumentation can monkey-patch
 * HTTP, pg, and other libraries.
 *
 * Configuration via environment:
 *   OTEL_EXPORTER_OTLP_ENDPOINT  — defaults to http://localhost:4318
 *   OTEL_SERVICE_NAME             — defaults to ride-matching-api
 *   OTEL_TRACING_ENABLED          — set to "false" to disable (default: true)
 */
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

import { env as getEnv } from '../config/env.validation';

const env = getEnv();
const enabled = env.OTEL_TRACING_ENABLED !== false;

let sdk: NodeSDK | undefined;

if (enabled) {
    const exporter = new OTLPTraceExporter({
        url: env.OTEL_EXPORTER_OTLP_ENDPOINT + '/v1/traces',
    });

    sdk = new NodeSDK({
        resource: resourceFromAttributes({
            [ATTR_SERVICE_NAME]: env.OTEL_SERVICE_NAME,
        }),
        traceExporter: exporter,
        instrumentations: [
            getNodeAutoInstrumentations({
                // Disable fs instrumentation (noisy)
                '@opentelemetry/instrumentation-fs': { enabled: false },
                // Enable HTTP + pg + express
                '@opentelemetry/instrumentation-http': { enabled: true },
                '@opentelemetry/instrumentation-express': { enabled: false },
                '@opentelemetry/instrumentation-pg': { enabled: true },
            }),
        ],
    });

    sdk.start();

    // Graceful shutdown
    const shutdown = async () => {
        try {
            await sdk?.shutdown();
        } catch (err) {
            console.error('OTel SDK shutdown error:', err);
        }
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

    console.log(`🔭 OpenTelemetry tracing enabled → ${env.OTEL_EXPORTER_OTLP_ENDPOINT}`);
} else {
    console.log('🔭 OpenTelemetry tracing disabled (OTEL_TRACING_ENABLED=false)');
}

export { sdk };
