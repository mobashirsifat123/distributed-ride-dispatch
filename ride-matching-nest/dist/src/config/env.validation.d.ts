import { z } from 'zod/v4';
declare const envSchema: z.ZodObject<{
    NODE_ENV: z.ZodDefault<z.ZodEnum<{
        development: "development";
        test: "test";
        production: "production";
    }>>;
    DATABASE_URL: z.ZodString;
    JWT_SECRET: z.ZodString;
    PORT: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<{
        info: "info";
        warn: "warn";
        error: "error";
        fatal: "fatal";
        debug: "debug";
        trace: "trace";
    }>>;
    OTEL_TRACING_ENABLED: z.ZodPipe<z.ZodDefault<z.ZodString>, z.ZodTransform<boolean, string>>;
    OTEL_EXPORTER_OTLP_ENDPOINT: z.ZodDefault<z.ZodString>;
    OTEL_SERVICE_NAME: z.ZodDefault<z.ZodString>;
}, z.core.$strip>;
export type Env = z.infer<typeof envSchema>;
export declare function validateEnv(): Env;
export declare function env(): Env;
export {};
