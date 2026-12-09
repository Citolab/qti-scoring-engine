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

describe('InlineChoiceInteractionTests', () => {
  const loadItem = (logger: ReturnType<typeof spyLogger>) =>
    new AssessmentItem(logger, getDocument('2x/ResponseProcessing/IMS-examples/inline_choice.xml'), getExpressionFactory());

  it('IMS_ExampleChoiceInlineResponseProcessing_Correct', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'Y', 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('1');
  });

  it('IMS_ExampleChoiceInlineResponseProcessing_Incorrect', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'L', 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('0');
  });

  it('IMS_ExampleChoiceInlineResponseProcessing_Missing', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    assessmentResult.addItemResult(assessmentItem.identifier);
    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('0');
  });
});
