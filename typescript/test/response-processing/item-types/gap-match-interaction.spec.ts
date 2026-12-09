import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponses,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

//<correctResponse>
//  <value>W G1</value>
//  <value>Su G2</value>
//</correctResponse>
//<mapping defaultValue="-1" lowerBound="0">
//  <mapEntry mapKey="W G1" mappedValue="1"/>
//  <mapEntry mapKey="Su G2" mappedValue="2"/>
//</mapping>
describe('GapMatchInteractionTests', () => {
  const loadItem = (logger: ReturnType<typeof spyLogger>) =>
    new AssessmentItem(logger, getDocument('2x/ResponseProcessing/IMS-examples/gap_match.xml'), getExpressionFactory());

  it('IMS_ExampleMatchInteractionResponseProcessing_Correct', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', ['W G1', 'Su G2'], 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('3');
  });

  it('IMS_ExampleMatchInteractionResponseProcessing_Party_Correct', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', ['Sp G1', 'Su G2'], 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('1');
  });

  it('IMS_ExampleMatchInteractionResponseProcessing_Missing', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    assessmentResult.addItemResult(assessmentItem.identifier);

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('0');
  });

  it('IMS_ExampleMatchInteractionResponseProcessing_Incorrect', () => {
    const logger = spyLogger();
    const assessmentItem = loadItem(logger);
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', ['A G1', 'Sp G2'], 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    const result = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(result).toBe('0');
  });
});
