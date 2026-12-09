import type { CustomOperator } from '../model/types.js';
import type { ConditionExpressionConstructor, ValueExpressionConstructor } from './base.js';

import { And } from './condition/and.js';
import { AnyN } from './condition/any-n.js';
import { Contains } from './condition/contains.js';
import { DurationGte } from './condition/duration-gte.js';
import { DurationLt } from './condition/duration-lt.js';
import { Equal } from './condition/equal.js';
import { EqualRounded } from './condition/equal-rounded.js';
import { ExitResponse } from './condition/exit-response.js';
import { Gt } from './condition/gt.js';
import { Gte } from './condition/gte.js';
import { Inside } from './condition/inside.js';
import { IsNull } from './condition/is-null.js';
import { LookupOutcomeValue } from './condition/lookup-outcome-value.js';
import { Lt } from './condition/lt.js';
import { Lte } from './condition/lte.js';
import { Match } from './condition/match.js';
import { Member } from './condition/member.js';
import { Not } from './condition/not.js';
import { Or } from './condition/or.js';
import { OutcomeCondition } from './condition/outcome-condition.js';
import { OutcomeElse } from './condition/outcome-else.js';
import { OutcomeElseIf } from './condition/outcome-else-if.js';
import { OutcomeIf } from './condition/outcome-if.js';
import { PatternMatch } from './condition/pattern-match.js';
import { ResponseCondition } from './condition/response-condition.js';
import { ResponseElse } from './condition/response-else.js';
import { ResponseElseIf } from './condition/response-else-if.js';
import { ResponseIf } from './condition/response-if.js';
import { ResponseProcessingFragment } from './condition/response-processing-fragment.js';
import { SetOutcomeValue } from './condition/set-outcome-value.js';
import { StringMatch } from './condition/string-match.js';
import { Substring } from './condition/substring.js';

import { ContainerSize } from './value/container-size.js';
import { CustomOperatorExpression } from './value/custom-operator.js';
import { Delete } from './value/delete.js';
import { Divide } from './value/divide.js';
import { Gcd } from './value/gcd.js';
import { Index } from './value/index.js';
import { IntegerDivide } from './value/integer-divide.js';
import { IntegerModulus } from './value/integer-modulus.js';
import { IntegerToFloat } from './value/integer-to-float.js';
import { Lcm } from './value/lcm.js';
import { MathConstant } from './value/math-constant.js';
import { MathOperator } from './value/math-operator.js';
import { Max } from './value/max.js';
import { Min } from './value/min.js';
import { Multiple } from './value/multiple.js';
import { Ordered } from './value/ordered.js';
import { Power } from './value/power.js';
import { Product } from './value/product.js';
import { Random } from './value/random.js';
import { Repeat } from './value/repeat.js';
import { Round } from './value/round.js';
import { RoundTo } from './value/round-to.js';
import { StatsOperator } from './value/stats-operator.js';
import { Subtract } from './value/subtract.js';
import { Sum } from './value/sum.js';
import { Truncate } from './value/truncate.js';

import { Correct } from './general/correct.js';
import { Default } from './general/default.js';
import { FieldValue } from './general/field-value.js';
import { MapResponse } from './general/map-response.js';
import { MapResponsePoint } from './general/map-response-point.js';
import { Null } from './general/null.js';
import { NumberCorrect } from './general/number-correct.js';
import { NumberSelected } from './general/number-selected.js';
import { QtiBaseValue } from './general/qti-base-value.js';
import { TestVariable } from './general/test-variable.js';
import { VariableProcessing } from './general/variable-processing.js';

import { parseCommaDecimal } from './custom-operators/parse-comma-decimal.js';
import { toAscii } from './custom-operators/to-ascii.js';
import { trim } from './custom-operators/trim.js';

/** The rules and conditions, by element name. Mutable, so tests can register their own. */
export const conditionExpressions = new Map<string, ConditionExpressionConstructor>([
  ['qti-and', And],
  ['qti-any-n', AnyN],
  ['qti-contains', Contains],
  ['qti-duration-gte', DurationGte],
  ['qti-duration-lt', DurationLt],
  ['qti-equal', Equal],
  ['qti-exit-response', ExitResponse],
  ['qti-inside', Inside],
  ['qti-equal-rounded', EqualRounded],
  ['qti-gt', Gt],
  ['qti-gte', Gte],
  ['qti-is-null', IsNull],
  ['qti-lookup-outcome-value', LookupOutcomeValue],
  ['qti-lt', Lt],
  ['qti-lte', Lte],
  ['qti-match', Match],
  ['qti-member', Member],
  ['qti-not', Not],
  ['qti-or', Or],
  ['qti-outcome-condition', OutcomeCondition],
  ['qti-outcome-else', OutcomeElse],
  ['qti-outcome-else-if', OutcomeElseIf],
  ['qti-outcome-if', OutcomeIf],
  ['qti-pattern-match', PatternMatch],
  ['qti-response-condition', ResponseCondition],
  ['qti-response-else', ResponseElse],
  ['qti-response-else-if', ResponseElseIf],
  ['qti-response-if', ResponseIf],
  ['qti-response-processing-fragment', ResponseProcessingFragment],
  ['qti-set-outcome-value', SetOutcomeValue],
  ['qti-string-match', StringMatch],
  ['qti-substring', Substring],
]);

/** The expressions that result in a value, by element name. */
export const valueExpressions = new Map<string, ValueExpressionConstructor>([
  ['qti-container-size', ContainerSize],
  ['qti-default', Default],
  ['qti-delete', Delete],
  ['qti-divide', Divide],
  ['qti-field-value', FieldValue],
  ['qti-gcd', Gcd],
  ['qti-index', Index],
  ['qti-integer-divide', IntegerDivide],
  ['qti-integer-modulus', IntegerModulus],
  ['qti-integer-to-float', IntegerToFloat],
  ['qti-lcm', Lcm],
  ['qti-math-constant', MathConstant],
  ['qti-math-operator', MathOperator],
  ['qti-multiple', Multiple],
  ['qti-ordered', Ordered],
  ['qti-power', Power],
  ['qti-product', Product],
  ['qti-random', Random],
  ['qti-repeat', Repeat],
  ['qti-round', Round],
  ['qti-round-to', RoundTo],
  ['qti-stats-operator', StatsOperator],
  ['qti-truncate', Truncate],
  ['qti-sum', Sum],
  ['qti-subtract', Subtract],
  ['qti-min', Min],
  ['qti-max', Max],
  ['qti-correct', Correct],
  ['qti-custom-operator', CustomOperatorExpression],
  ['qti-map-response', MapResponse],
  ['qti-map-response-point', MapResponsePoint],
  ['qti-null', Null],
  ['qti-number-correct', NumberCorrect], // not supported but added to suppress the error
  ['qti-number-selected', NumberSelected],
  ['qti-base-value', QtiBaseValue],
  ['qti-test-variables', TestVariable],
  // outcome and response processing read variables differently; this picks the right one
  ['qti-variable', VariableProcessing],
]);

/**
 * The built-in custom operators. A read-only template: each factory copies these into its own
 * registry rather than the caller's operators being added here.
 */
export const builtInCustomOperators: ReadonlyMap<string, CustomOperator> = new Map<string, CustomOperator>([
  ['depcp:ParseCommaDecimal', parseCommaDecimal],
  ['questify:ParseCommaDecimal', parseCommaDecimal],
  ['qade:ParseCommaDecimal', parseCommaDecimal],
  ['depcp:ToAscii', toAscii],
  ['questify:ToAscii', toAscii],
  ['qade:ToAscii', toAscii],
  ['depcp:Trim', trim],
  ['questify:Trim', trim],
  ['qade:Trim', trim],
]);
