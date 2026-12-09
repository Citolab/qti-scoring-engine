import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../../src/core/model/assessment-result.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponse,
  changeResponse,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

describe('ChoiceInteractionTests', () => {
  it('ChoiceInteractionResponseProcessingDictotoom', () => {
    const logger = spyLogger();

    const assessmentResult = new AssessmentResult(
      logger,
      getDocument('2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml'),
    );
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/ITM-50069.xml'),
      getExpressionFactory(),
    );

    processResponses(assessmentItem, assessmentResult, logger);

    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50069', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  /** Verify that the score is correct when there are multiple correct answers */
  it('ChoiceInteraction_Multiple_Keys', () => {
    const logger = spyLogger();

    const assessmentResult = new AssessmentResult(
      logger,
      getDocument('2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml'),
    );
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml'),
      getExpressionFactory(),
    );

    // A = correct
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreA = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');
    // B = incorrect
    changeResponse(assessmentResult, 'ITM-50066', 'RESPONSE', 'B');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreB = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');

    // C = correct
    changeResponse(assessmentResult, 'ITM-50066', 'RESPONSE', 'C');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreC = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');

    expect(scoreA).toBe('1');
    expect(scoreB).toBe('0');
    expect(scoreC).toBe('1');
  });

  it('IMS_Example_ChoiceInteractionResponseProcessingDictotoom', () => {
    const logger = spyLogger();

    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/choice.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'ChoiceA', 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    const scoreValueA = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    changeResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'ChoiceB');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValueB = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    changeResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', 'ChoiceC');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValueC = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');

    expect(scoreValueA).toBe('1');
    expect(scoreValueB).toBe('0');
    expect(scoreValueC).toBe('0');
  });
});
