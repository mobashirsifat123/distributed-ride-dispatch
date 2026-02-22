import { LoggerService } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
export declare class StructuredLoggerService implements LoggerService {
    private readonly cls;
    private readonly logger;
    constructor(cls: ClsService);
    log(message: string, ...optionalParams: any[]): void;
    error(message: string, ...optionalParams: any[]): void;
    warn(message: string, ...optionalParams: any[]): void;
    debug(message: string, ...optionalParams: any[]): void;
    verbose(message: string, ...optionalParams: any[]): void;
    fatal(message: string, ...optionalParams: any[]): void;
    info(message: string, context?: Record<string, any>): void;
    logWarn(message: string, context?: Record<string, any>): void;
    logError(message: string, context?: Record<string, any>): void;
    private getBaseContext;
    private enrichContext;
}
