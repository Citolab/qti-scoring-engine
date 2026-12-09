import type { ProcessingType } from '../../model/types.js';
import { ResponseIf } from './response-if.js';

/** qti-outcome-if: qti-response-if for outcome processing. */
export class OutcomeIf extends ResponseIf {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }
}
