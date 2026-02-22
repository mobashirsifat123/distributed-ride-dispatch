"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FailureInjector = void 0;
const nestjs_cls_1 = require("nestjs-cls");
class FailureInjector {
    static throwIf(expectedFailureMode) {
        const isNotProd = process.env.NODE_ENV === 'development' ||
            process.env.NODE_ENV === 'test';
        if (!isNotProd) {
            return;
        }
        const cls = nestjs_cls_1.ClsServiceManager.getClsService();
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
exports.FailureInjector = FailureInjector;
//# sourceMappingURL=failure-injector.js.map