import { doubleToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { doubleToString } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/**
 * qti-math-operator: the built-in mathematical function named by the name attribute. Angles
 * are in radians. A function that is undefined for its argument (sqrt of a negative number,
 * log of zero) is NULL.
 */
export class MathOperator extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const name = this.getAttributeValue('name');
    const numbers = getNumbers(this.expressions, ctx, `qti-math-operator ${name}`);
    if (!numbers) {
      return null;
    }
    const expectedArguments = name === 'atan2' ? 2 : 1;
    if (numbers.length !== expectedArguments) {
      ctx.logError(`qti-math-operator ${name} expects ${expectedArguments} child expression(s), found: ${numbers.length}`);
      return null;
    }
    const value = numbers[0]!;
    let result: number;
    switch (name) {
      case 'sin': result = Math.sin(value); break;
      case 'cos': result = Math.cos(value); break;
      case 'tan': result = Math.tan(value); break;
      case 'secant': result = 1.0 / Math.cos(value); break;
      case 'cosecant': result = 1.0 / Math.sin(value); break;
      case 'cotangent': result = 1.0 / Math.tan(value); break;
      case 'asin': result = Math.asin(value); break;
      case 'acos': result = Math.acos(value); break;
      case 'atan': result = Math.atan(value); break;
      case 'atan2': result = Math.atan2(value, numbers[1]!); break;
      case 'sinh': result = Math.sinh(value); break;
      case 'cosh': result = Math.cosh(value); break;
      case 'tanh': result = Math.tanh(value); break;
      case 'exp': result = Math.exp(value); break;
      case 'log': result = Math.log10(value); break;
      case 'ln': result = Math.log(value); break;
      case 'sqrt': result = Math.sqrt(value); break;
      case 'abs': result = Math.abs(value); break;
      case 'floor': result = Math.floor(value); break;
      case 'ceil': result = Math.ceil(value); break;
      case 'signum': result = value === 0.0 ? 0.0 : value < 0.0 ? -1.0 : 1.0; break;
      case 'toDegrees': result = value * (180.0 / Math.PI); break;
      case 'toRadians': result = value * (Math.PI / 180.0); break;
      default:
        ctx.logError(`Unsupported name in qti-math-operator: '${name}'`);
        return null;
    }
    if (!Number.isFinite(result)) {
      ctx.logInformation(`qti-math-operator ${name}(${doubleToString(value)}) has no finite result, returning null.`);
      return null;
    }
    return doubleToBaseValue(result);
  }
}
