import { describe, expect, it } from 'vitest';
import type { BaseValue } from '../../../src/core/model/types.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

function apply(qtiXml: string): BaseValue | null {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([]));
  const expression = getExpressionFactory().getValueExpression(parseElement(qtiXml), true);
  return expression!.apply(context);
}

/** double.Parse(value, CultureInfo.InvariantCulture) */
function doubleParse(value: string | null | undefined): number {
  const result = Number(value);
  if (value === null || value === undefined || value.trim() === '' || Number.isNaN(result)) {
    throw new Error(`Not a double: ${value}`);
  }
  return result;
}

function number(qtiXml: string): number {
  return doubleParse(apply(qtiXml)!.value);
}

function container(...values: string[]): string {
  const baseValues = values.map((value) => `<qti-base-value base-type="float">${value}</qti-base-value>`).join('');
  return `<qti-multiple>${baseValues}</qti-multiple>`;
}

/** Assert.Equal(expected, actual, precision): both rounded to that many decimals. */
function roundTo(value: number, precision: number): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

describe('MathOperatorTests', () => {
  it('Product_Multiplies_Its_Children', () => {
    expect(
      number(`<qti-product>
                    <qti-base-value base-type="integer">3</qti-base-value>
                    <qti-base-value base-type="integer">50</qti-base-value>
                </qti-product>`),
    ).toBe(150);
  });

  it('Divide_Returns_A_Float', () => {
    expect(
      number(`<qti-divide>
                    <qti-base-value base-type="float">10.0</qti-base-value>
                    <qti-base-value base-type="float">2.0</qti-base-value>
                </qti-divide>`),
    ).toBe(5.0);
  });

  it('Divide_By_Zero_Is_Null', () => {
    expect(
      apply(`<qti-divide>
                    <qti-base-value base-type="float">10.0</qti-base-value>
                    <qti-base-value base-type="float">0</qti-base-value>
                </qti-divide>`),
    ).toBeNull();
  });

  it('IntegerDivide_Rounds_Down', () => {
    expect(
      number(`<qti-integer-divide>
                    <qti-base-value base-type="integer">7</qti-base-value>
                    <qti-base-value base-type="integer">3</qti-base-value>
                </qti-integer-divide>`),
    ).toBe(2);
  });

  it('IntegerModulus_Returns_The_Remainder', () => {
    expect(
      number(`<qti-integer-modulus>
                    <qti-base-value base-type="integer">7</qti-base-value>
                    <qti-base-value base-type="integer">3</qti-base-value>
                </qti-integer-modulus>`),
    ).toBe(1);
  });

  it('Power_Raises_To_The_Power_Of_The_Second_Child', () => {
    expect(
      number(`<qti-power>
                    <qti-base-value base-type="float">2</qti-base-value>
                    <qti-base-value base-type="float">3</qti-base-value>
                </qti-power>`),
    ).toBe(8);
  });

  it('RoundTo_Rounds_To_Decimal_Places', () => {
    expect(
      number(`<qti-round-to figures="2" rounding-mode="decimalPlaces">
                    <qti-base-value base-type="float">3.14159</qti-base-value>
                </qti-round-to>`),
    ).toBe(3.14);
  });

  it('RoundTo_Rounds_To_Significant_Figures', () => {
    expect(
      number(`<qti-round-to figures="3" rounding-mode="significantFigures">
                    <qti-base-value base-type="float">3.14159</qti-base-value>
                </qti-round-to>`),
    ).toBe(3.14);
  });

  it('Truncate_Cuts_Towards_Zero', () => {
    expect(number('<qti-truncate><qti-base-value base-type="float">6.8</qti-base-value></qti-truncate>')).toBe(6);
    expect(number('<qti-truncate><qti-base-value base-type="float">-6.8</qti-base-value></qti-truncate>')).toBe(-6);
  });

  it('IntegerToFloat_Changes_The_BaseType', () => {
    const result = apply('<qti-integer-to-float><qti-base-value base-type="integer">3</qti-base-value></qti-integer-to-float>');

    expect(result!.baseType).toBe('float');
    expect(doubleParse(result!.value)).toBe(3.0);
  });

  it('MathOperator_Calculates_The_Named_Function', () => {
    expect(number('<qti-math-operator name="sqrt"><qti-base-value base-type="float">16</qti-base-value></qti-math-operator>')).toBe(4);
    expect(number('<qti-math-operator name="abs"><qti-base-value base-type="float">-2</qti-base-value></qti-math-operator>')).toBe(2);
    expect(number('<qti-math-operator name="log"><qti-base-value base-type="float">1000</qti-base-value></qti-math-operator>')).toBe(3);
    expect(
      number('<qti-math-operator name="ln"><qti-base-value base-type="float">2.718281828459045</qti-base-value></qti-math-operator>'),
    ).toBe(1);
  });

  it('MathOperator_Without_A_Finite_Result_Is_Null', () => {
    expect(apply('<qti-math-operator name="sqrt"><qti-base-value base-type="float">-1</qti-base-value></qti-math-operator>')).toBeNull();
  });

  it('MathConstant_Returns_Pi_And_E', () => {
    expect(number('<qti-math-constant name="pi"/>')).toBe(Math.PI);
    expect(number('<qti-math-constant name="e"/>')).toBe(Math.E);
  });

  it('StatsOperator_Calculates_The_Mean', () => {
    expect(number(`<qti-stats-operator name="mean">${container('2', '4', '9')}</qti-stats-operator>`)).toBe(5);
  });

  it('StatsOperator_Calculates_The_Median', () => {
    expect(number(`<qti-stats-operator name="median">${container('1', '3', '4', '7')}</qti-stats-operator>`)).toBe(3.5);
  });

  it('StatsOperator_Calculates_The_Population_Standard_Deviation', () => {
    expect(number(`<qti-stats-operator name="popSD">${container('2', '4', '4', '4', '5', '5', '7', '9')}</qti-stats-operator>`)).toBe(2);
  });

  it('StatsOperator_Calculates_The_Sample_Standard_Deviation', () => {
    // mean 4.5, sum of squares 13.5, divided by n - 1 is 2.7, the square root of which is 1.643
    expect(
      roundTo(number(`<qti-stats-operator name="sampleSD">${container('2', '4', '4', '5', '5', '7')}</qti-stats-operator>`), 3),
    ).toBe(roundTo(1.643, 3));
  });

  it('Gcd_And_Lcm', () => {
    expect(
      number(`<qti-gcd>
                    <qti-base-value base-type="integer">12</qti-base-value>
                    <qti-base-value base-type="integer">18</qti-base-value>
                    <qti-base-value base-type="integer">24</qti-base-value>
                </qti-gcd>`),
    ).toBe(6);
    expect(
      number(`<qti-lcm>
                    <qti-base-value base-type="integer">4</qti-base-value>
                    <qti-base-value base-type="integer">6</qti-base-value>
                </qti-lcm>`),
    ).toBe(12);
  });

  it('A_Child_That_Is_Not_A_Number_Makes_The_Operator_Null', () => {
    expect(
      apply(`<qti-product>
                    <qti-base-value base-type="integer">3</qti-base-value>
                    <qti-null/>
                </qti-product>`),
    ).toBeNull();
  });
});
