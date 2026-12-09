import { describe, expect, it } from 'vitest';
import { DefaultExpressionFactory } from '../../src/core/expressions/factory.js';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../src/core/model/assessment-result.js';
import type { BaseValue, CustomOperator } from '../../src/core/model/types.js';
import type { ResponseProcessingOptions } from '../../src/core/options.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import { findElementsByElementAndAttributeValue, getAttributeValue, textValue } from '../../src/core/xml.js';
import {
  addCandidateResponse,
  getBasicAssessmentResult,
  getExpressionFactory,
  getScoreForItem,
  parseXml,
  spyLogger,
} from '../helpers.js';

/**
 * A custom operator that returns a record, the way a delivery engine's own operator can.
 */
const RecordOperator: CustomOperator = (): BaseValue => ({
  identifier: 'record',
  baseType: 'float',
  cardinality: 'record',
  fields: new Map<string, BaseValue>([
    ['factor', { identifier: 'factor', baseType: 'float', cardinality: 'single', value: '2.5' }],
  ]),
});

/**
 * Record cardinality: QTI_CONTEXT, record variables in the result and qti-field-value.
 */
describe('RecordAndContextTests', () => {
  const ItemIdentifier = 'ITM-RECORD';

  const Item = (declarations: string, responseProcessing: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                ${declarations}
                <qti-response-processing>${responseProcessing}</qti-response-processing>
            </qti-assessment-item>`;

  /**
   * Scores 1 when the expression is true, so a test can assert on a single score.
   */
  const ScoreWhen = (condition: string): string =>
    `<qti-response-condition>
                    <qti-response-if>
                        ${condition}
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>`;

  const Process = (
    itemXml: string,
    assessmentResult: AssessmentResult,
    options: ResponseProcessingOptions | null = null,
  ): AssessmentResult => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());
    return processResponses(assessmentItem, assessmentResult, logger, options);
  };

  const ResultWithResponse = (): AssessmentResult =>
    addCandidateResponse(getBasicAssessmentResult(), ItemIdentifier, 'RESPONSE', 'A', 'identifier', 'single');

  /**
   * A result holding a record response variable, as a delivery engine writes it.
   */
  const ResultWithRecordResponse = (): AssessmentResult => {
    const logger = spyLogger();
    return new AssessmentResult(
      logger,
      parseXml(`
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001" environmentIdentifier="ENV_1"/>
                    <itemResult identifier="${ItemIdentifier}" datestamp="2026-09-17T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="record">
                            <candidateResponse>
                                <value fieldIdentifier="stringValue" baseType="string">hello</value>
                                <value fieldIdentifier="floatValue" baseType="float">1.5</value>
                            </candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>`.trim()),
    );
  };

  it('FieldValue_Reads_A_Field_Of_QtiContext', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-match>
                    <qti-field-value field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">900001</qti-base-value>
                </qti-match>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('FieldValue_Of_A_Field_That_Is_Not_There_Is_Null', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-is-null>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                </qti-is-null>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('QtiContext_Takes_The_Fields_The_Caller_Provides', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-match>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">ENV_1</qti-base-value>
                </qti-match>`),
    );
    const options: ResponseProcessingOptions = {
      qtiContextFields: { environmentIdentifier: 'ENV_1' },
    };

    const result = Process(itemXml, ResultWithResponse(), options);

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('QtiContext_Reads_The_EnvironmentIdentifier_Of_The_Result', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-match>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">ENV_1</qti-base-value>
                </qti-match>`),
    );

    const result = Process(itemXml, ResultWithRecordResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('FieldValue_Reads_A_Field_Of_A_Record_Response', () => {
    const itemXml = Item(
      '',
      `<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="floatValue"><qti-variable identifier="RESPONSE"/></qti-field-value>
                </qti-set-outcome-value>`,
    );

    const result = Process(itemXml, ResultWithRecordResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1.5');
  });

  /**
   * A record response with the given values, as a PCI that reports several values (a moment and a
   * position) gives it. No values: the candidate did not respond.
   */
  const ResultWithRecord = (values: string): AssessmentResult => {
    const logger = spyLogger();
    return new AssessmentResult(
      logger,
      parseXml(`
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="${ItemIdentifier}" datestamp="2026-10-14T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="record">
                            <candidateResponse>${values}</candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>`.trim()),
    );
  };

  const TimeBetween3And5 = `<qti-and>
                <qti-gte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-gte>
                <qti-lte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">5</qti-base-value></qti-lte>
            </qti-and>`;

  it('A_Comparison_On_A_Field_Of_A_Record_Without_A_Response_Is_False', () => {
    const itemXml = Item('', ScoreWhen(TimeBetween3And5));

    const result = Process(itemXml, ResultWithRecord(''));

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('0');
  });

  it('Every_Field_Of_A_Record_Without_A_Response_Is_Null', () => {
    const itemXml = Item(
      '',
      ScoreWhen(
        `<qti-is-null><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value></qti-is-null>`,
      ),
    );

    const result = Process(itemXml, ResultWithRecord(''));

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it.each([['gt'], ['gte'], ['lt'], ['lte']])('A_Comparison_With_A_Field_That_Is_Not_There_Is_False(%s)', (op) => {
    const itemXml = Item(
      '',
      ScoreWhen(
        `<qti-${op}><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-${op}>`,
      ),
    );

    const result = Process(itemXml, ResultWithRecord(`<value fieldIdentifier="point" baseType="point">455 250</value>`));

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('0');
  });

  it('Scores_A_Moment_And_A_Position_From_One_Record', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-and>${TimeBetween3And5}
                <qti-inside shape="circle" coords="460,245,60"><qti-field-value field-identifier="point"><qti-variable identifier="RESPONSE"/></qti-field-value></qti-inside>
            </qti-and>`),
    );

    const hit = Process(
      itemXml,
      ResultWithRecord(
        `<value fieldIdentifier="time" baseType="float">4.1</value><value fieldIdentifier="point" baseType="point">455 250</value>`,
      ),
    );
    const miss = Process(
      itemXml,
      ResultWithRecord(
        `<value fieldIdentifier="time" baseType="float">4.1</value><value fieldIdentifier="point" baseType="point">100 100</value>`,
      ),
    );

    expect(getScoreForItem(hit, ItemIdentifier, 'SCORE')).toBe('1');
    expect(getScoreForItem(miss, ItemIdentifier, 'SCORE')).toBe('0');
  });

  it('FieldValue_On_Something_That_Is_Not_A_Record_Is_Null', () => {
    const itemXml = Item(
      '',
      ScoreWhen(`<qti-is-null>
                    <qti-field-value field-identifier="floatValue"><qti-variable identifier="RESPONSE"/></qti-field-value>
                </qti-is-null>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('A_Record_Outcome_Is_Written_Back_To_The_Result', () => {
    const itemXml = Item(
      `<qti-outcome-declaration identifier="CONTEXT_COPY" cardinality="record"/>`,
      `<qti-set-outcome-value identifier="CONTEXT_COPY"><qti-variable identifier="QTI_CONTEXT"/></qti-set-outcome-value>`,
    );

    const result = Process(itemXml, ResultWithResponse());

    const itemResult = findElementsByElementAndAttributeValue(result.document, 'itemResult', 'identifier', ItemIdentifier)[0];
    const outcomeVariable = findElementsByElementAndAttributeValue(
      itemResult!,
      'outcomeVariable',
      'identifier',
      'CONTEXT_COPY',
    )[0];
    expect(getAttributeValue(outcomeVariable!, 'cardinality')).toBe('record');
    const candidateField = findElementsByElementAndAttributeValue(
      outcomeVariable!,
      'value',
      'fieldIdentifier',
      'candidateIdentifier',
    )[0];
    expect(textValue(candidateField!)).toBe('900001');
    expect(getAttributeValue(candidateField!, 'baseType')).toBe('identifier');
  });

  it('FieldValue_Reads_A_Record_A_CustomOperator_Returned', () => {
    const logger = spyLogger();
    const expressionFactory = new DefaultExpressionFactory({ 'test:Record': RecordOperator }, logger);
    const itemXml = Item(
      '',
      `<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor">
                        <qti-custom-operator definition="test:Record"><qti-variable identifier="RESPONSE"/></qti-custom-operator>
                    </qti-field-value>
                </qti-set-outcome-value>`,
    );
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), expressionFactory);

    const result = processResponses(assessmentItem, ResultWithResponse(), logger);

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('2.5');
  });

  it('Default_Returns_The_Declared_Record', () => {
    const declarations = `<qti-outcome-declaration identifier="CONFIG" cardinality="record">
                    <qti-default-value>
                        <qti-value field-identifier="factor" base-type="float">0.5</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>`;
    const itemXml = Item(
      declarations,
      `<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor"><qti-default identifier="CONFIG"/></qti-field-value>
                </qti-set-outcome-value>`,
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('0.5');
  });

  it('A_Record_Outcome_Starts_At_Its_Declared_Default', () => {
    const declarations = `<qti-outcome-declaration identifier="CONFIG" cardinality="record">
                    <qti-default-value>
                        <qti-value field-identifier="factor" base-type="float">0.5</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>`;
    const itemXml = Item(
      declarations,
      `<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor"><qti-variable identifier="CONFIG"/></qti-field-value>
                </qti-set-outcome-value>`,
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('0.5');
  });
});
