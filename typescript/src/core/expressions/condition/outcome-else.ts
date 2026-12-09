import type { ProcessingType } from '../../model/types.js';
import { ResponseElse } from './response-else.js';

/** qti-outcome-else: qti-response-else for outcome processing. */
export class OutcomeElse extends ResponseElse {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }
}
