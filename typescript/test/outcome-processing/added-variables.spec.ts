import { describe, expect, it } from 'vitest';
import { findElementByName, findElementsByElementAndAttributeValue, getAttributeValue } from '../../src/core/xml.js';
import { addVariablesAndStartOutcomeProcessing, getScoreForTest, loggedTimes, spyLogger } from '../helpers.js';

/** The tests that only score fixtures are outcome cases: conformance/cases/outcomes-*.json. */
describe('AddedVariablesTests', () => {
  /** Verify that the SCORE_TOTAL_WEIGHTED and SCORE_TOTAL nodes are correct when WEIGHT hasn't been set */
  it('OutcomeProcessing_Without_Weights', () => {
    const mockLogger = spyLogger();
    const assessmentResult = addVariablesAndStartOutcomeProcessing(
      'Test_Toets_Without_Weights',
      'AssessmentResult_Add_OutcomeVariable',
      mockLogger,
    );

    // missing weight identifier must be logged as a warning
    expect(loggedTimes(mockLogger.error, 'TST-Test_toets - 900001: Cannot find weight: WEIGHT for item: ITM-SN02945')).toBe(4);

    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('2');
  });

  /** BUG: https://github.com/Citolab/qti-scoring-engine/issues/1 */
  it('OutcomeProcessing_Replaces_Score', () => {
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Update_OutcomeVariable_With_Score');
    const numberOfOutcomeScoreTotalElements = findElementsByElementAndAttributeValue(
      assessmentResult.document,
      'outcomeVariable',
      'identifier',
      'SCORE_TOTAL',
    ).length;
    const numberOfOutcomeScoreElements = findElementsByElementAndAttributeValue(
      findElementByName(assessmentResult.document, 'testResult')!,
      'outcomeVariable',
      'identifier',
      'SCORE',
    ).length;

    expect(numberOfOutcomeScoreTotalElements).toBe(1);
    expect(numberOfOutcomeScoreElements).toBe(1);
  });

  it('OutcomeProcessing_Correct_BaseType', () => {
    const assessmentResultFloat = addVariablesAndStartOutcomeProcessing('Test_Toets_Float', 'AssessmentResult_BaseType_Check');
    const assessmentResultInteger = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_BaseType_Check');

    const baseTypeFloat = getAttributeValue(
      findElementsByElementAndAttributeValue(
        findElementByName(assessmentResultFloat.document, 'testResult')!,
        'outcomeVariable',
        'identifier',
        'SCORE',
      )[0]!,
      'baseType',
    );
    const baseTypeInteger = getAttributeValue(
      findElementsByElementAndAttributeValue(
        findElementByName(assessmentResultInteger.document, 'testResult')!,
        'outcomeVariable',
        'identifier',
        'SCORE',
      )[0]!,
      'baseType',
    );

    expect(baseTypeFloat).toBe('float');
    expect(baseTypeInteger).toBe('integer');
  });

});
