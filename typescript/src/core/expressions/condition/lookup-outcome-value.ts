import { float32ToString, tryParseFloat } from '../../numbers.js';
import { isContainer, type OutcomeValue, type OutcomeVariable } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { getOutcomeDeclaration, getOutcomeVariable } from '../helpers.js';

/**
 * qti-lookup-outcome-value: sets an outcome to the value its match table or interpolation
 * table gives for the value of the child expression.
 */
export class LookupOutcomeValue extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const outcomeIdentifier = this.getAttributeValue('identifier');
    const rawOutcomeVariable = this.expressions[0]?.apply(ctx) ?? null;
    if (!rawOutcomeVariable) {
      ctx.logError('No outcome identifier could be found for the raw score to use with interpolation.');
      return false;
    }
    const outcomeDeclaration = getOutcomeDeclaration(outcomeIdentifier, ctx);
    if (!outcomeDeclaration) {
      return false;
    }
    const outcomeVariable = getOutcomeVariable(outcomeIdentifier, outcomeDeclaration, ctx);
    if (!outcomeVariable) {
      // cannot happen: the variable is created from the declaration when it is missing
      return false;
    }

    if (outcomeDeclaration.matchTable) {
      // a match table maps an exact source value, so it is looked up as written and
      // only compared as a number when both sides are one.
      const rawValue = rawOutcomeVariable.value ?? null;
      const matchEntry = outcomeDeclaration.matchTable.find((m) => isSameSourceValue(m?.sourceValue, rawValue));
      if (matchEntry) {
        setLookedUpValue(outcomeVariable, matchEntry.targetValue);
        return true;
      }
      ctx.logError(`Could not find lookup value: ${rawValue ?? ''} in the match table of ${outcomeIdentifier}`);
      return false;
    }
    if (!outcomeDeclaration.interpolationTable) {
      ctx.logError(`Lookup refers to variable without interpolation or match table: ${outcomeIdentifier}`);
      return false;
    }
    // a container (or NULL) has no single value to look up
    const rawNumber = rawOutcomeVariable.value ?? null;
    const value = rawNumber === null ? null : tryParseFloat(rawNumber);
    if (value !== null) {
      const lookupEntry = outcomeDeclaration.interpolationTable.find((i) => i !== null && i.sourceValue === value);
      if (lookupEntry) {
        setLookedUpValue(outcomeVariable, lookupEntry.targetValue);
        return true;
      }
      ctx.logError(`Could not find lookup value: ${float32ToString(value)}`);
    } else {
      ctx.logError(
        `Could not convert value: ${rawOutcomeVariable.value ?? ''} to float. Cannot search for the interpolation value`,
      );
    }
    return false;
  }
}

/**
 * A multiple or ordered outcome keeps its members in values: the value looked up becomes a
 * container of one.
 */
function setLookedUpValue(outcomeVariable: OutcomeVariable, targetValue: OutcomeValue): void {
  if (isContainer(outcomeVariable)) {
    // Convert.ToString(targetValue, InvariantCulture): a float is written as C# writes a float
    const member =
      targetValue === null || targetValue === undefined
        ? null
        : typeof targetValue === 'number'
          ? float32ToString(targetValue)
          : targetValue;
    outcomeVariable.values = member === null ? [] : [member];
    outcomeVariable.value = null;
    return;
  }
  outcomeVariable.value = targetValue;
}

function isSameSourceValue(sourceValue: string | null | undefined, rawValue: string | null): boolean {
  if (sourceValue === null || sourceValue === undefined || rawValue === null) {
    return false;
  }
  if (sourceValue === rawValue) {
    return true;
  }
  const source = tryParseFloat(sourceValue);
  const raw = tryParseFloat(rawValue);
  return source !== null && raw !== null && source === raw;
}
