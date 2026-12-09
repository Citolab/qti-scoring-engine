import { describe, expect, it } from 'vitest';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

const True =
  '<qti-gte><qti-base-value base-type="float">1</qti-base-value><qti-base-value base-type="float">1</qti-base-value></qti-gte>';
const False =
  '<qti-gte><qti-base-value base-type="float">0</qti-base-value><qti-base-value base-type="float">1</qti-base-value></qti-gte>';

function execute(qtiXml: string): boolean {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([]));
  const expression = getExpressionFactory().getConditionExpression(parseElement(qtiXml), true);
  return expression!.execute(context);
}

describe('LogicOperatorTests', () => {
  it('AnyN_Is_True_Between_Min_And_Max', () => {
    expect(execute(`<qti-any-n min="2" max="3">${True}${True}${False}</qti-any-n>`)).toBe(true);
  });

  it('AnyN_Is_False_Below_Min', () => {
    expect(execute(`<qti-any-n min="2" max="3">${True}${False}${False}</qti-any-n>`)).toBe(false);
  });

  it('AnyN_Is_False_Above_Max', () => {
    expect(execute(`<qti-any-n min="1" max="2">${True}${True}${True}</qti-any-n>`)).toBe(false);
  });

  it('PatternMatch_Matches_The_Whole_Value', () => {
    expect(
      execute('<qti-pattern-match pattern="[0-9]{3}"><qti-base-value base-type="string">123</qti-base-value></qti-pattern-match>'),
    ).toBe(true);
    expect(
      execute('<qti-pattern-match pattern="[0-9]{3}"><qti-base-value base-type="string">1234</qti-base-value></qti-pattern-match>'),
    ).toBe(false);
    expect(
      execute('<qti-pattern-match pattern="[0-9]{3}"><qti-base-value base-type="string">12a</qti-base-value></qti-pattern-match>'),
    ).toBe(false);
  });

  it('PatternMatch_With_An_Invalid_Pattern_Is_False', () => {
    expect(
      execute('<qti-pattern-match pattern="[0-9"><qti-base-value base-type="string">123</qti-base-value></qti-pattern-match>'),
    ).toBe(false);
  });

  it('Inside_Checks_A_Point_Against_A_Shape', () => {
    expect(
      execute('<qti-inside shape="circle" coords="100,100,15"><qti-base-value base-type="point">100 105</qti-base-value></qti-inside>'),
    ).toBe(true);
    expect(
      execute('<qti-inside shape="circle" coords="100,100,15"><qti-base-value base-type="point">200 200</qti-base-value></qti-inside>'),
    ).toBe(false);
  });

  it('Inside_Supports_A_Rect', () => {
    expect(
      execute('<qti-inside shape="rect" coords="0,0,100,100"><qti-base-value base-type="point">50 50</qti-base-value></qti-inside>'),
    ).toBe(true);
    expect(
      execute('<qti-inside shape="rect" coords="0,0,100,100"><qti-base-value base-type="point">150 50</qti-base-value></qti-inside>'),
    ).toBe(false);
  });

  it('DurationLt_Compares_Two_Durations', () => {
    expect(
      execute(
        '<qti-duration-lt><qti-base-value base-type="duration">10.5</qti-base-value><qti-base-value base-type="duration">20</qti-base-value></qti-duration-lt>',
      ),
    ).toBe(true);
    expect(
      execute(
        '<qti-duration-lt><qti-base-value base-type="duration">20</qti-base-value><qti-base-value base-type="duration">20</qti-base-value></qti-duration-lt>',
      ),
    ).toBe(false);
  });

  it('DurationGte_Compares_Two_Durations', () => {
    expect(
      execute(
        '<qti-duration-gte><qti-base-value base-type="duration">20</qti-base-value><qti-base-value base-type="duration">20</qti-base-value></qti-duration-gte>',
      ),
    ).toBe(true);
    expect(
      execute(
        '<qti-duration-gte><qti-base-value base-type="duration">10</qti-base-value><qti-base-value base-type="duration">20</qti-base-value></qti-duration-gte>',
      ),
    ).toBe(false);
  });
});
