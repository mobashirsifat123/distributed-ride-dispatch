"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateEnv = validateEnv;
exports.env = env;
const v4_1 = require("zod/v4");
const envSchema = v4_1.z.object({
    NODE_ENV: v4_1.z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: v4_1.z
        .string()
        .url('DATABASE_URL must be a valid URL')
        .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
        message: 'DATABASE_URL must start with postgresql:// or postgres://',
    }),
    JWT_SECRET: v4_1.z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters — generate with: openssl rand -base64 48'),
    PORT: v4_1.z.coerce.number().int().positive().default(3001),
    LOG_LEVEL: v4_1.z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    OTEL_TRACING_ENABLED: v4_1.z
        .string()
        .default('true')
        .transform((v) => v !== 'false'),
    OTEL_EXPORTER_OTLP_ENDPOINT: v4_1.z.string().url().default('http://localhost:4318'),
    OTEL_SERVICE_NAME: v4_1.z.string().default('ride-matching-api'),
});
function validateEnv() {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
        const errors = result.error.issues.map((issue) => `  ✗ ${issue.path.join('.')}: ${issue.message}`);
        console.error('\n┌──────────────────────────────────────────────────┐');
        console.error('│ ❌  Environment validation failed                │');
        console.error('└──────────────────────────────────────────────────┘');
        console.error(errors.join('\n'));
        console.error('\nSee .env.example for required variables.\n');
        process.exit(1);
    }
    return result.data;
}
let _env = null;
function env() {
    if (!_env) {
        _env = validateEnv();
    }
    return _env;
}
//# sourceMappingURL=env.validation.js.map