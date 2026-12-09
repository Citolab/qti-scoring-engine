import { describe, expect, it } from 'vitest';
import { compareSingleValues } from '../../src/core/expressions/helpers.js';
import { toBaseType, type BaseType } from '../../src/core/model/types.js';
import { findElementsByName, getAttributeValue, identifier, textValue } from '../../src/core/xml.js';
import {
  addCandidateResponse,
  engine,
  getBasicAssessmentResult,
  getDefaultResponseProcessingContext,
  loggedTimes,
  parseXml,
  spyLogger,
} from '../helpers.js';

describe('SerializationAndBaseTypeTests', () => {
  /**
   * An item that copies a literal into a string outcome, so whatever is in
   * outcomeValue ends up being written to the assessmentResult.
   */
  const ItemWritingStringOutcome = (outcomeValue: string): Document =>
    parseXml(`<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-TEXT" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="FEEDBACK" cardinality="single" baseType="string"/>
  <responseProcessing><responseCondition><responseIf>
    <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
    <setOutcomeValue identifier="FEEDBACK"><baseValue baseType="string">${outcomeValue}</baseValue></setOutcomeValue>
  </responseIf></responseCondition></responseProcessing>
</assessmentItem>`);

  const Score = (item: Document, itemIdentifier: string): Document => {
    const result = getBasicAssessmentResult();
    addCandidateResponse(result, itemIdentifier, 'RESPONSE', 'test', 'string', 'single');
    return engine.processResponses({
      assessmentItems: [item],
      assessmentResults: [result.document],
      logger: spyLogger(),
    })[0]!;
  };

  it.each([
    // written as XML entities in the item, so these are the decoded values the engine handles
    ['Jip &amp; Janneke', 'Jip & Janneke'],
    ['2 &lt; 3', '2 < 3'],
    ['3 &gt; 2', '3 > 2'],
    ['she said &quot;yes&quot;', 'she said "yes"'],
    ['a &amp; b &lt; c &gt; d', 'a & b < c > d'],
  ])('OutcomeValuesNeedingXmlEscapingRoundTrip(%s, %s)', (literalInItem, expected) => {
    // These used to be interpolated straight into an XML string and parsed back,
    // so an ampersand or angle bracket in an outcome threw XmlException.
    const scored = Score(ItemWritingStringOutcome(literalInItem), 'ITM-TEXT');

    const outcome = findElementsByName(scored, 'outcomeVariable').find((o) => identifier(o) === 'FEEDBACK');
    const value = textValue(findElementsByName(outcome!, 'value')[0]!);
    expect(value).toBe(expected);
  });

  // BaseType is a string union in TS, spelled as in the specification, so GetString() is the value itself.
  it.each<[string, BaseType, string]>([
    ['identifier', 'identifier', 'identifier'],
    ['float', 'float', 'float'],
    ['integer', 'integer', 'integer'],
    ['string', 'string', 'string'],
    ['pair', 'pair', 'pair'],
    ['directedPair', 'directedPair', 'directedPair'],
    ['point', 'point', 'point'],
    ['boolean', 'boolean', 'boolean'],
    ['duration', 'duration', 'duration'],
    ['file', 'file', 'file'],
    ['uri', 'uri', 'uri'],
    ['intOrIdentifier', 'intOrIdentifier', 'intOrIdentifier'],
  ])('EveryBaseTypeRoundTripsThroughItsSpecName(%s, %s, %s)', (name, expected, expectedName) => {
    expect(toBaseType(name)).toBe(expected);
    expect(expected).toBe(expectedName);
  });

  it('AnUnknownBaseTypeFallsBackToStringAndIsLogged', () => {
    const log = spyLogger();
    expect(toBaseType('somethingElse', log.warn)).toBe('string');
    expect(loggedTimes(log.warn)).toBe(1);
  });

  it('ABooleanOutcomeIsWrittenBackAsBoolean', () => {
    const item = parseXml(`<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-BOOL" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="PASSED" cardinality="single" baseType="boolean"/>
  <responseProcessing><responseCondition><responseIf>
    <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
    <setOutcomeValue identifier="PASSED"><baseValue baseType="boolean">true</baseValue></setOutcomeValue>
  </responseIf></responseCondition></responseProcessing>
</assessmentItem>`);

    const outcome = findElementsByName(Score(item, 'ITM-BOOL'), 'outcomeVariable').find((o) => identifier(o) === 'PASSED');

    // it used to come back as baseType="string", which is not what the item declared
    expect(getAttributeValue(outcome!, 'baseType')).toBe('boolean');
    expect(textValue(findElementsByName(outcome!, 'value')[0]!)).toBe('true');
  });

  it('BooleanValuesCompareAsBooleansNotText', () => {
    const ctx = getDefaultResponseProcessingContext(null);
    expect(compareSingleValues('true', 'TRUE', 'boolean', ctx)).toBe(true);
    expect(compareSingleValues('true', 'false', 'boolean', ctx)).toBe(false);
  });
});
