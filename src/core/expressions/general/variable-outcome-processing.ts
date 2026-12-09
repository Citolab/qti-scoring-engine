import type { BaseValue, ProcessingType } from '../../model/types.js';
import { floatToBaseValue, outcomeVariableToBaseValue } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { OutcomeProcessorContext } from '../../processing/outcome-processor.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-variable in outcome processing: a test outcome, else a variable the delivery engine
 * provides (QTI_CONTEXT), else an outcome of an item written as 'itemIdentifier.outcomeIdentifier'.
 */
export class VariableOutcomeProcessing extends ValueExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }

  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    const weightIdentifier = this.getAttributeValue('weight-identifier');
    const outcomeVariable = ctx.outcomeVariables?.get(identifier);
    if (outcomeVariable) {
      return outcomeVariableToBaseValue(outcomeVariable);
    }
    const contextVariable = ctx.contextVariables?.get(identifier);
    if (contextVariable) {
      return contextVariable;
    }
    // it is probably itemResult outcome.
    const splittedIdentifier = identifier.split('.');
    if (splittedIdentifier.length > 1 && ctx instanceof OutcomeProcessorContext) {
      const itemIdentifier = splittedIdentifier.slice(0, -1).join('.');
      const outcomeIdentifier = splittedIdentifier[splittedIdentifier.length - 1]!;
      return ctx.getItemResultBaseValue(itemIdentifier, outcomeIdentifier, weightIdentifier);
    }
    // Deviation from C#: C# casts to OutcomeProcessorContext and would throw outside outcome
    // processing; an item outcome is not found there instead.
    ctx.logError(`Cannot find variable ${identifier}`);
    return floatToBaseValue(0);
  }
}
