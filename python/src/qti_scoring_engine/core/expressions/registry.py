from __future__ import annotations

from collections.abc import Callable
from types import MappingProxyType

from ..model.types import CustomOperator
from .base import ConditionExpression, ValueExpression
from .condition.and_ import And
from .condition.any_n import AnyN
from .condition.contains import Contains
from .condition.duration_gte import DurationGte
from .condition.duration_lt import DurationLt
from .condition.equal import Equal
from .condition.equal_rounded import EqualRounded
from .condition.exit_response import ExitResponse
from .condition.gt import Gt
from .condition.gte import Gte
from .condition.inside import Inside
from .condition.is_null import IsNull
from .condition.lookup_outcome_value import LookupOutcomeValue
from .condition.lt import Lt
from .condition.lte import Lte
from .condition.match import Match
from .condition.member import Member
from .condition.not_ import Not
from .condition.or_ import Or
from .condition.outcome_condition import OutcomeCondition
from .condition.outcome_else import OutcomeElse
from .condition.outcome_else_if import OutcomeElseIf
from .condition.outcome_if import OutcomeIf
from .condition.pattern_match import PatternMatch
from .condition.response_condition import ResponseCondition
from .condition.response_else import ResponseElse
from .condition.response_else_if import ResponseElseIf
from .condition.response_if import ResponseIf
from .condition.response_processing_fragment import ResponseProcessingFragment
from .condition.set_outcome_value import SetOutcomeValue
from .condition.string_match import StringMatch
from .condition.substring import Substring
from .custom_operators.parse_comma_decimal import parse_comma_decimal
from .custom_operators.to_ascii import to_ascii
from .custom_operators.trim import trim
from .general.correct import Correct
from .general.default import Default
from .general.field_value import FieldValue
from .general.map_response import MapResponse
from .general.map_response_point import MapResponsePoint
from .general.null import Null
from .general.number_correct import NumberCorrect
from .general.number_selected import NumberSelected
from .general.qti_base_value import QtiBaseValue
from .general.test_variable import TestVariable
from .general.variable_processing import VariableProcessing
from .value.container_size import ContainerSize
from .value.custom_operator import CustomOperatorExpression
from .value.delete import Delete
from .value.divide import Divide
from .value.gcd import Gcd
from .value.index import Index
from .value.integer_divide import IntegerDivide
from .value.integer_modulus import IntegerModulus
from .value.integer_to_float import IntegerToFloat
from .value.lcm import Lcm
from .value.math_constant import MathConstant
from .value.math_operator import MathOperator
from .value.max import Max
from .value.min import Min
from .value.multiple import Multiple
from .value.ordered import Ordered
from .value.power import Power
from .value.product import Product
from .value.random import Random
from .value.repeat import Repeat
from .value.round import Round
from .value.round_to import RoundTo
from .value.stats_operator import StatsOperator
from .value.subtract import Subtract
from .value.sum import Sum
from .value.truncate import Truncate

ConditionExpressionConstructor = Callable[[], ConditionExpression]
ValueExpressionConstructor = Callable[[], ValueExpression]

condition_expressions: dict[str, ConditionExpressionConstructor] = {
    "qti-and": And,
    "qti-any-n": AnyN,
    "qti-contains": Contains,
    "qti-duration-gte": DurationGte,
    "qti-duration-lt": DurationLt,
    "qti-equal": Equal,
    "qti-exit-response": ExitResponse,
    "qti-inside": Inside,
    "qti-equal-rounded": EqualRounded,
    "qti-gt": Gt,
    "qti-gte": Gte,
    "qti-is-null": IsNull,
    "qti-lookup-outcome-value": LookupOutcomeValue,
    "qti-lt": Lt,
    "qti-lte": Lte,
    "qti-match": Match,
    "qti-member": Member,
    "qti-not": Not,
    "qti-or": Or,
    "qti-outcome-condition": OutcomeCondition,
    "qti-outcome-else": OutcomeElse,
    "qti-outcome-else-if": OutcomeElseIf,
    "qti-outcome-if": OutcomeIf,
    "qti-pattern-match": PatternMatch,
    "qti-response-condition": ResponseCondition,
    "qti-response-else": ResponseElse,
    "qti-response-else-if": ResponseElseIf,
    "qti-response-if": ResponseIf,
    "qti-response-processing-fragment": ResponseProcessingFragment,
    "qti-set-outcome-value": SetOutcomeValue,
    "qti-string-match": StringMatch,
    "qti-substring": Substring,
}
"""The rules and conditions, by element name. Mutable, so tests can register their own."""

value_expressions: dict[str, ValueExpressionConstructor] = {
    "qti-container-size": ContainerSize,
    "qti-default": Default,
    "qti-delete": Delete,
    "qti-divide": Divide,
    "qti-field-value": FieldValue,
    "qti-gcd": Gcd,
    "qti-index": Index,
    "qti-integer-divide": IntegerDivide,
    "qti-integer-modulus": IntegerModulus,
    "qti-integer-to-float": IntegerToFloat,
    "qti-lcm": Lcm,
    "qti-math-constant": MathConstant,
    "qti-math-operator": MathOperator,
    "qti-multiple": Multiple,
    "qti-ordered": Ordered,
    "qti-power": Power,
    "qti-product": Product,
    "qti-random": Random,
    "qti-repeat": Repeat,
    "qti-round": Round,
    "qti-round-to": RoundTo,
    "qti-stats-operator": StatsOperator,
    "qti-truncate": Truncate,
    "qti-sum": Sum,
    "qti-subtract": Subtract,
    "qti-min": Min,
    "qti-max": Max,
    "qti-correct": Correct,
    "qti-custom-operator": CustomOperatorExpression,
    "qti-map-response": MapResponse,
    "qti-map-response-point": MapResponsePoint,
    "qti-null": Null,
    "qti-number-correct": NumberCorrect,  # not supported but added to suppress the error
    "qti-number-selected": NumberSelected,
    "qti-base-value": QtiBaseValue,
    "qti-test-variables": TestVariable,
    # outcome and response processing read variables differently; this picks the right one
    "qti-variable": VariableProcessing,
}
"""The expressions that result in a value, by element name."""

built_in_custom_operators: MappingProxyType[str, CustomOperator] = MappingProxyType(
    {
        "depcp:ParseCommaDecimal": parse_comma_decimal,
        "questify:ParseCommaDecimal": parse_comma_decimal,
        "qade:ParseCommaDecimal": parse_comma_decimal,
        "depcp:ToAscii": to_ascii,
        "questify:ToAscii": to_ascii,
        "qade:ToAscii": to_ascii,
        "depcp:Trim": trim,
        "questify:Trim": trim,
        "qade:Trim": trim,
    }
)
"""
The built-in custom operators. A read-only template: each factory copies these into its own
registry rather than the caller's operators being added here.
"""
