import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../../src/core/model/assessment-result.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import { changeResponse, getDocument, getExpressionFactory, getScoreForItem, spyLogger } from '../../helpers.js';

describe('MapEntryTests', () => {
  /** Verify that score 1 is equal to the first answer in the mapping */
  it('ChoiceInteraction_MapEntry_From_Template', () => {
    const logger = spyLogger();
    const assessmentResultXDocument = getDocument('2x/ResponseProcessing/AssessmentResult_Mapping_A.xml');
    const assessmentItemXDocument = getDocument('2x/ResponseProcessing/ITM-50069_Mapping.xml');
    const assessmentResult = new AssessmentResult(logger, assessmentResultXDocument);
    const assessmentItem = new AssessmentItem(logger, assessmentItemXDocument, getExpressionFactory());

    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValueA = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    // change the response
    changeResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'B');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValueB = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    changeResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'C');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValueC = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    expect(scoreValueA).toBe('0');
    expect(scoreValueB).toBe('1');
    expect(scoreValueC).toBe('2');
  });
});
