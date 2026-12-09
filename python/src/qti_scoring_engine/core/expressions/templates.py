"""
The standard response processing templates, written out in full. An item that refers to one
gets this response processing instead. Kept as element descriptions rather than XML text, so
adding one to an item needs no parser.
"""

from __future__ import annotations

from ..xml import ElementSpec


def _variable(identifier: str) -> ElementSpec:
    return ElementSpec(name="qti-variable", attributes={"identifier": identifier})


def _set_score(value: ElementSpec) -> ElementSpec:
    return ElementSpec(name="qti-set-outcome-value", attributes={"identifier": "SCORE"}, children=[value])


def _float_value(text: str) -> ElementSpec:
    return ElementSpec(name="qti-base-value", attributes={"base-type": "float"}, text=text)


def _score_zero_when_null(mapper: str) -> ElementSpec:
    return ElementSpec(
        name="qti-response-processing",
        children=[
            ElementSpec(
                name="qti-response-condition",
                children=[
                    ElementSpec(
                        name="qti-response-if",
                        children=[
                            ElementSpec(name="qti-is-null", children=[_variable("RESPONSE")]),
                            _set_score(_float_value("0")),
                        ],
                    ),
                    ElementSpec(
                        name="qti-response-else",
                        children=[
                            _set_score(ElementSpec(name=mapper, attributes={"identifier": "RESPONSE"}))
                        ],
                    ),
                ],
            )
        ],
    )


templates: dict[str, ElementSpec] = {
    "match_correct": ElementSpec(
        name="qti-response-processing",
        children=[
            ElementSpec(
                name="qti-response-condition",
                children=[
                    ElementSpec(
                        name="qti-response-if",
                        children=[
                            ElementSpec(
                                name="qti-match",
                                children=[
                                    _variable("RESPONSE"),
                                    ElementSpec(name="qti-correct", attributes={"identifier": "RESPONSE"}),
                                ],
                            ),
                            _set_score(_float_value("1")),
                        ],
                    ),
                    ElementSpec(name="qti-response-else", children=[_set_score(_float_value("0"))]),
                ],
            )
        ],
    ),
    "map_response": _score_zero_when_null("qti-map-response"),
    "map_response_point": _score_zero_when_null("qti-map-response-point"),
}
