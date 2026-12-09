import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponse,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

describe('HotspotInteractionTests', () => {
  const score = (value: string): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/hotspot.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', value, 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleHotspotResponseProcessing_Correct', () => {
    const result = score('A');
    expect(result).toBe('1');
  });

  it('IMS_ExampleHotspotResponseProcessing_Inorrect', () => {
    const result = score('B');
    expect(result).toBe('0');
  });
});
