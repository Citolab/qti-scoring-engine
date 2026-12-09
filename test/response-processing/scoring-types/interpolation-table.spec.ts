import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../../src/core/model/assessment-result.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import { getDocument, getExpressionFactory, getScoreForItem, spyLogger } from '../../helpers.js';

describe('InterpolationTableTests', () => {
  /** Verify that interpolation is applied and results in the correct raw_score and score */
  it('ResponseProcessing_Interpolation_Correct_Score_And_Raw_Score', () => {
    const logger = spyLogger();

    const assessmentResult = new AssessmentResult(
      logger,
      getDocument('2x/ResponseProcessing/AssessmentResult_Interpolation.xml'),
    );
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/083-Verklanking-Speciale-Tekens.xml'),
      getExpressionFactory(),
    );

    processResponses(assessmentItem, assessmentResult, logger);

    const scoreValue = getScoreForItem(assessmentResult, 'ITM-083-Verklanking-Speciale-Tekens', 'SCORE');
    const rawScoreValue = getScoreForItem(assessmentResult, 'ITM-083-Verklanking-Speciale-Tekens', 'RAW_SCORE');

    expect(scoreValue).toBe('8');
    expect(rawScoreValue).toBe('1');
  });
});
