import type { BaseValue, Cardinality, ProcessingType } from '../../model/types.js';
import { outcomeVariableToBaseValue } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-variable in response processing: a response variable, else an outcome variable, else a
 * variable the delivery engine provides (QTI_CONTEXT).
 */
export class VariableResponseProcessing extends ValueExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    const responseVariable = ctx.responseVariables.get(identifier);
    if (responseVariable) {
      if (responseVariable.cardinality === 'record') {
        return {
          identifier,
          baseType: responseVariable.baseType,
          cardinality: 'record',
          fields: responseVariable.fields ?? null,
        };
      }
      const cardinality: Cardinality = ctx.responseDeclarations.get(identifier)?.cardinality ?? 'single';
      return {
        baseType: responseVariable.baseType,
        value: cardinality === 'single' ? (responseVariable.value ?? null) : '',
        // For multiple cardinality always expose the full list of values, even when it holds
        // one value (e.g. a gapMatch with one correct pair). The length > 1 check is a
        // WORKAROUND FOR INVALID RESPONSE DECLARATIONS that only applies to single-declared
        // responses that unexpectedly carry multiple values.
        values:
          cardinality === 'single'
            ? responseVariable.values && responseVariable.values.length > 1
              ? responseVariable.values
              : null
            : (responseVariable.values ?? null),
        identifier,
        cardinality,
      };
    }
    const outcomeVariable = ctx.outcomeVariables.get(identifier);
    if (outcomeVariable) {
      return outcomeVariableToBaseValue(outcomeVariable);
    }
    const contextVariable = ctx.contextVariables.get(identifier);
    if (contextVariable) {
      return contextVariable;
    }
    ctx.logInformation(`Cannot find variable for identifier: ${identifier}`);
    return null;
  }
}
