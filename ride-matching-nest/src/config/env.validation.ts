/**
 * Environment Validation
 *
 * Validates all required environment variables at startup using Zod.
 * Fails fast with clear error messages if any required variable is
 * missing or invalid.
 *
 * Import this module early in bootstrap (before NestFactory.create)
 * to ensure the app never starts with an invalid configuration.
 */
import { z } from 'zod/v4';

const envSchema = z.object({
    // ── Required ────────────────────────────────────────────────────
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    DATABASE_URL: z
        .string()
        .url('DATABASE_URL must be a valid URL')
        .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
            message: 'DATABASE_URL must start with postgresql:// or postgres://',
        }),

    JWT_SECRET: z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters — generate with: openssl rand -base64 48'),

    // ── Optional (safe defaults) ────────────────────────────────────
    PORT: z.coerce.number().int().positive().default(3001),

    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    // ── Optional: OpenTelemetry ─────────────────────────────────────
    OTEL_TRACING_ENABLED: z
        .string()
        .default('true')
        .transform((v) => v !== 'false'),

    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().default('http://localhost:4318'),

    OTEL_SERVICE_NAME: z.string().default('ride-matching-api'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Parse and validate environment variables.
 * Call this at the very top of `main.ts` before creating the NestJS app.
 * Throws with a clear formatted error on validation failure.
 */
export function validateEnv(): Env {
    const result = envSchema.safeParse(process.env);

    if (!result.success) {
        const errors = result.error.issues.map(
            (issue) => `  ✗ ${issue.path.join('.')}: ${issue.message}`,
        );

        console.error('\n┌──────────────────────────────────────────────────┐');
        console.error('│ ❌  Environment validation failed                │');
        console.error('└──────────────────────────────────────────────────┘');
        console.error(errors.join('\n'));
        console.error('\nSee .env.example for required variables.\n');

        process.exit(1);
    }

    return result.data;
}

/**
 * Singleton: validated env, available after validateEnv() has been called.
 */
let _env: Env | null = null;

export function env(): Env {
    if (!_env) {
        _env = validateEnv();
    }
    return _env;
}
