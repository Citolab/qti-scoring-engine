import { describe, expect, it } from 'vitest';
import {
  float32ToString,
  formatFloat32,
  formatValue,
  roundToDecimals,
  roundToSignificantDigits,
  toInt,
  tryParseFloat,
  tryParseInt,
} from '../src/core/numbers.js';

// The expected values below were produced by the C# engine (.NET 9, InvariantCulture).
describe('numbers behave as in the C# engine', () => {
  it.each([
    ['0.1', '0.1'],
    ['0.3', '0.3'],
    ['1.5', '1.5'],
    ['2', '2'],
    ['1234567.8', '1234568'],
    ['12345678', '12345680'],
    ['0.000001', '0.000001'],
    ['1e-7', '0.0000001'],
    ['0.30000000000000004', '0.3'],
    ['3.14159265358979', '3.141593'],
    ['-0.5', '-0.5'],
    ['1e20', '100000000000000000000'],
    ['100.25', '100.25'],
  ])('writes %s as %s, like float.ToString("0.############")', (input, expected) => {
    expect(formatValue(input)).toBe(expected);
  });

  it('leaves a value that is not a number alone', () => {
    expect(formatValue('A')).toBe('A');
    expect(formatValue(null)).toBe(null);
  });

  it('adds 0.1 and 0.2 up to 0.3 in float, as C# does', () => {
    const sum = Math.fround(tryParseFloat('0.1')! + tryParseFloat('0.2')!);
    expect(formatFloat32(sum)).toBe('0.3');
    expect(tryParseFloat(float32ToString(sum))).toBe(tryParseFloat('0.3'));
  });

  it('writes the shortest text of a float, like float.ToString()', () => {
    expect(float32ToString(Math.fround(3.14159265358979))).toBe('3.1415927');
    expect(float32ToString(Math.fround(1234567.8))).toBe('1234567.8');
    expect(float32ToString(0)).toBe('0');
  });

  it.each([
    ['  2 ', 2],
    ['.5', 0.5],
    ['5.', 5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['1,5', null],
    ['12 euro', null],
    ['', null],
  ])('parses %j like float.TryParse(NumberStyles.Float)', (input, expected) => {
    expect(tryParseFloat(input)).toEqual(expected);
  });

  it('reads integers written with a zero fraction, and with a sign', () => {
    expect(tryParseInt('1.0')).toBe(1);
    expect(tryParseInt('-1')).toBe(-1);
    expect(tryParseInt('1.5')).toBe(null);
  });

  it('rounds half away from zero', () => {
    expect(roundToDecimals(2.5, 0)).toBe(3);
    expect(roundToDecimals(-2.5, 0)).toBe(-3);
    expect(roundToDecimals(1.235, 2)).toBeCloseTo(1.24, 10);
  });

  it('rounds to significant digits on the decimal value, like System.Decimal', () => {
    expect(roundToSignificantDigits(1.005, 3)).toBe(1.01);
    expect(roundToSignificantDigits(3.175, 3)).toBe(3.18);
    expect(roundToSignificantDigits(3.1749, 3)).toBe(3.17);
    expect(roundToSignificantDigits(-1234.5, 2)).toBe(-1200);
  });

  it('casts to int like (int) in .NET 9: truncating, and saturating outside the int range', () => {
    expect(toInt(3.7)).toBe(3);
    expect(toInt(-3.7)).toBe(-3);
    expect(toInt(2147483647.9)).toBe(2147483647);
    expect(toInt(1e10)).toBe(2147483647);
    expect(toInt(-1e10)).toBe(-2147483648);
    expect(toInt(Infinity)).toBe(2147483647);
    expect(toInt(-Infinity)).toBe(-2147483648);
    expect(toInt(NaN)).toBe(0);
  });
});
