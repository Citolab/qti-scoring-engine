import type { ProcessingType } from '../../model/types.js';
import { ResponseCondition } from './response-condition.js';

/** qti-outcome-condition: qti-response-condition for outcome processing. */
export class OutcomeCondition extends ResponseCondition {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }
}
