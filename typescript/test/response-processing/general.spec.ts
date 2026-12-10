import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../src/core/model/assessment-result.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import { descendants, findElementsByElementAndAttributeValue } from '../../src/core/xml.js';
import {
  getDocument,
  getExpressionFactory,
  loggedTimes,
  parseXml,
  serialize,
  spyLogger,
} from '../helpers.js';

/** The tests that only score fixtures are response cases: conformance/cases (see conformance/README.md). */
describe('GeneralTests', () => {
  const load = (assessmentResultFile: string, assessmentItemFile: string) => {
    const logger = spyLogger();
    const assessmentResult = new AssessmentResult(logger, getDocument(assessmentResultFile));
    const assessmentItem = new AssessmentItem(logger, getDocument(assessmentItemFile), getExpressionFactory());
    return { logger, assessmentResult, assessmentItem };
  };

  /**
   * BUG: https://github.com/Citolab/qti-scoring-engine/issues/1
   */
  it('Rescore_Update_No_Double_Outcomes', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml');

    processResponses(assessmentItem, assessmentResult, logger);
    const itemResult = findElementsByElementAndAttributeValue(assessmentResult.document, 'itemResult', 'identifier', 'ITM-50066')[0];
    const numberOfOutcomeScoreTotalElements = findElementsByElementAndAttributeValue(itemResult!, 'outcomeVariable', 'identifier', 'SCORE').length;

    expect(numberOfOutcomeScoreTotalElements).toBe(1);
  });

  /**
   * Verify that an exception is thrown when an item has interpolation but no identifier/variable can be found in the LookupOutcomeValue element
   */
  it('ResponseProcessing_Interpolation_LogsError_No_Identifier_In_LookupOutcomeValue', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Interpolation.xml', '2x/ResponseProcessing/083-Verklanking-Speciale-Tekens_No_Identifier_For_Variable_In_LookupOutcomeValue.xml');

    processResponses(assessmentItem, assessmentResult, logger);
    //No outcome identifier could be found for the raw score to use with interpolation.
    expect(loggedTimes(logger.error, 'No outcome identifier could be found for the raw score to use with interpolation.')).toBe(1);
  });

  it.each([
    ['30/ResponseProcessing/IMS-examples/assessment_result_external_machine.xml', '30/ResponseProcessing/IMS-examples/text-entry-qti3.xml'],
    ['2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml'],
  ])('ResponseProcessing_Should_Keep_Local_Namespace(%s, %s)', (assessmentResultFile, assessmentItemFile) => {
    const { logger, assessmentResult, assessmentItem } = load(assessmentResultFile, assessmentItemFile);

    const result = processResponses(assessmentItem, assessmentResult, logger);

    expect(result).not.toBeNull();

    // Empty xmlns check is done on the written XML, read back: //*[namespace-uri() = '' and local-name() != '']
    const rawXml = serialize(result.document);
    const xmlDoc = parseXml(rawXml);
    const nodesWithEmptyXmlns = descendants(xmlDoc).filter((element) => !element.namespaceURI);

    // No empty xmlns should be found
    expect(nodesWithEmptyXmlns).toHaveLength(0);
  });
});
