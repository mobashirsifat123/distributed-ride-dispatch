import { ClsServiceManager } from 'nestjs-cls';

/**
 * Utility for resilience testing and fault injection.
 * Reads 'x-inject-failure' from the current CLS context and throws
 * specific errors corresponding to the requested failure mode.
 */
export class FailureInjector {
    /**
     * Throws an error if the specified failure mode is active in the
     * current request context. This should only be used in non-production environments.
     */
    static throwIf(expectedFailureMode: string): void {
        const isNotProd =
            process.env.NODE_ENV === 'development' ||
            process.env.NODE_ENV === 'test';

        if (!isNotProd) {
            return;
        }

        const cls = ClsServiceManager.getClsService();
        if (!cls.isActive()) {
            return;
        }

        const activeFailureMode = cls.get('injectFailure');
        if (activeFailureMode === expectedFailureMode) {
            switch (activeFailureMode) {
                case 'matching_tx_mid_drop':
                    throw new Error('INJECTED_FAILURE: Database connection dropped mid-transaction');
                case 'matching_timeout':
                    throw new Error('INJECTED_FAILURE: Transaction timed out');
                default:
                    throw new Error(`INJECTED_FAILURE: Unknown failure mode: ${activeFailureMode}`);
            }
        }
    }
}
