import type { BaseType, BaseValue } from '../../model/types.js';
import { copyFields, isContainer, outcomeValueToString } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-default: the declared default value of an outcome or response variable, NULL when the
 * declaration has none.
 */
export class Default extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    if (!identifier) {
      ctx.logError('qti-default is missing the identifier attribute.');
      return null;
    }
    const outcomeDeclaration = ctx.outcomeDeclarations?.get(identifier);
    if (outcomeDeclaration) {
      if (outcomeDeclaration.cardinality === 'record') {
        return toRecord(identifier, outcomeDeclaration.baseType, outcomeDeclaration.defaultFields);
      }
      if (isContainer(outcomeDeclaration)) {
        if (!outcomeDeclaration.defaultValues || outcomeDeclaration.defaultValues.length === 0) {
          return null;
        }
        return {
          identifier,
          baseType: outcomeDeclaration.baseType,
          cardinality: outcomeDeclaration.cardinality,
          values: [...outcomeDeclaration.defaultValues],
        };
      }
      const defaultValue = outcomeValueToString(outcomeDeclaration.defaultValue);
      if (defaultValue === null) {
        return null;
      }
      return {
        identifier,
        baseType: outcomeDeclaration.baseType,
        cardinality: outcomeDeclaration.cardinality,
        value: defaultValue,
      };
    }
    const responseDeclaration = ctx.responseDeclarations?.get(identifier);
    if (responseDeclaration) {
      if (responseDeclaration.cardinality === 'record') {
        return toRecord(identifier, responseDeclaration.baseType, responseDeclaration.defaultFields);
      }
      if (!responseDeclaration.defaultValues || responseDeclaration.defaultValues.length === 0) {
        return null;
      }
      const isSingle = responseDeclaration.cardinality === 'single';
      return {
        identifier,
        baseType: responseDeclaration.baseType,
        cardinality: responseDeclaration.cardinality,
        value: isSingle ? (responseDeclaration.defaultValues[0] ?? null) : null,
        values: isSingle ? null : responseDeclaration.defaultValues,
      };
    }
    ctx.logError(`qti-default cannot find a declaration for identifier: ${identifier}`);
    return null;
  }
}

function toRecord(
  identifier: string,
  baseType: BaseType,
  defaultFields: Map<string, BaseValue> | null | undefined,
): BaseValue | null {
  if (!defaultFields) {
    return null;
  }
  return {
    identifier,
    baseType,
    cardinality: 'record',
    fields: copyFields(defaultFields),
  };
}
