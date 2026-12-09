import { ExitResponseSignal } from '../../errors.js';
import type { ProcessingType } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * qti-exit-response: ends response processing for this attempt. The rules that follow it
 * are skipped; the outcomes that were already set are kept.
 */
export class ExitResponse extends ConditionExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  execute(ctx: ProcessingContext): boolean {
    ctx.logInformation('qti-exit-response: response processing ends here.');
    throw new ExitResponseSignal();
  }
}
