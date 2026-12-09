import { isContainer, toValueList } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { getOutcomeDeclaration, getOutcomeVariable } from '../helpers.js';

/** qti-set-outcome-value: writes the value of its child expression to an outcome. */
export class SetOutcomeValue extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const outcomeIdentifier = this.getAttributeValue('identifier');
    if (!outcomeIdentifier) {
      ctx.logError('Cannot find attribute identifier');
      return false;
    }
    if (!ctx.outcomeDeclarations.has(outcomeIdentifier)) {
      ctx.logError(`Cannot find outcomeDeclaration: ${outcomeIdentifier}`);
      return false;
    }
    const outcomeDeclaration = getOutcomeDeclaration(outcomeIdentifier, ctx)!;
    const outcomeVariable = getOutcomeVariable(outcomeIdentifier, outcomeDeclaration, ctx);
    if (!outcomeVariable) {
      return false;
    }
    if (this.expressions.length !== 1) {
      ctx.logError(`Unexpected childs: ${this.expressions.length} in SetOutcomeValue`);
      return true;
    }
    const value = this.expressions[0]!.apply(ctx);
    if (value?.fields) {
      // a record is held in its fields, there is no single value to write
      outcomeVariable.cardinality = 'record';
      outcomeVariable.fields = value.fields;
      outcomeVariable.value = null;
    } else if (isContainer(outcomeDeclaration)) {
      // a multiple or ordered outcome holds every member; a single value is a container of one
      // and NULL (qti-null, an unset variable) empties it.
      outcomeVariable.cardinality = outcomeDeclaration.cardinality;
      outcomeVariable.values = [...(toValueList(value) ?? [])];
      outcomeVariable.value = null;
    } else {
      // a container written to a single outcome: only a container of one fits
      let singleValue = value?.value ?? null;
      if (singleValue === null && value?.values && value.values.length > 0) {
        if (value.values.length > 1) {
          ctx.logError(
            `A container of ${value.values.length} values cannot be written to single outcome: ${outcomeIdentifier}. Using the first value.`,
          );
        }
        singleValue = value.values[0] ?? null;
      }
      outcomeVariable.value = singleValue;
    }
    return true;
  }
}
