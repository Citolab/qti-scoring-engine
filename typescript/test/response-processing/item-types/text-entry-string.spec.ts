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

describe('TextEntryStringTests', () => {
  /** The response is added before the item is loaded, as in the C# tests. */
  const scoreResponseFirst = (itemIdentifier: string, response: string, itemPath: string): string | null => {
    const logger = spyLogger();

    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, itemIdentifier, 'RESPONSE', response, 'string', 'single');
    const assessmentItem = new AssessmentItem(logger, getDocument(itemPath), getExpressionFactory());

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, itemIdentifier, 'SCORE');
  };

  /** The item is loaded before the response is added, as in the C# tests. */
  const scoreItemFirst = (itemIdentifier: string, response: string, itemPath: string): string | null => {
    const logger = spyLogger();

    const assessmentResult = getBasicAssessmentResult();
    const assessmentItem = new AssessmentItem(logger, getDocument(itemPath), getExpressionFactory());
    addCandidateResponse(assessmentResult, itemIdentifier, 'RESPONSE', response, 'string', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, itemIdentifier, 'SCORE');
  };

  const textEntry = (response: string): string | null => {
    const logger = spyLogger();

    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/text_entry.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', response, 'string', 'single');
    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('TextEntryCorrect', () => {
    const scoreValue = scoreResponseFirst('ITM-1004', 'rek', '2x/ResponseProcessing/1004.xml');
    expect(scoreValue).toBe('1');
  });

  it('TextEntryIncorrect', () => {
    const scoreValue = scoreResponseFirst('ITM-1004', 'fout', '2x/ResponseProcessing/1004.xml');
    expect(scoreValue).toBe('0');
  });

  it('TextEntryIncorrectCasing', () => {
    const scoreValue = scoreResponseFirst('ITM-1004', 'rEK', '2x/ResponseProcessing/1004.xml');
    expect(scoreValue).toBe('0');
  });

  it('TextEntryCorrectCasing', () => {
    const scoreValue = scoreResponseFirst('ITM-1004', 'rEK', '2x/ResponseProcessing/1004-CaseInsensitive.xml');
    expect(scoreValue).toBe('1');
  });

  it('IMS_ExampleChoiceInlineResponseProcessing_Correct', () => {
    const result = textEntry('York');
    expect(result).toBe('1');
  });

  it('IMS_ExampleChoiceInlineResponseProcessing_Partially_Correct', () => {
    const result = textEntry('york');
    expect(result).toBe('0.5');
  });

  it('IMS_ExampleChoiceInlineResponseProcessing_Incorrect', () => {
    const result = textEntry('newyork');
    expect(result).toBe('0');
  });

  //CustomOperators
  it('TextEntryCustomOperatorAsciiCorrect', () => {
    const scoreValue = scoreItemFirst('ITM-1', 'tést', '2x/ResponseProcessing/CustomOperators.xml');
    expect(scoreValue).toBe('1');
  });

  it('TextEntryCustomOperatorAsciiCorrect2', () => {
    const scoreValue = scoreItemFirst('ITM-1', 'tḝst', '2x/ResponseProcessing/CustomOperators.xml');
    expect(scoreValue).toBe('1');
  });

  it('TextEntryCustomOperatorAsciiAndTrimCorrect', () => {
    const scoreValue = scoreItemFirst('ITM-1', ' tḝst ', '2x/ResponseProcessing/CustomOperators.xml');
    expect(scoreValue).toBe('1');
  });

  it('TextEntryCustomOperatorAsciiAndTrimIncorrect', () => {
    const scoreValue = scoreItemFirst('ITM-1', ' fout ', '2x/ResponseProcessing/CustomOperators.xml');
    expect(scoreValue).toBe('0');
  });
});
