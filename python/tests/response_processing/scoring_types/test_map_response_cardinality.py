# ruff: noqa: E501
"""
Ported from typescript/test/response-processing/scoring-types/map-response-cardinality.spec.ts
(MapResponseCardinalityTests).

Mapping a response that holds more than one value, read from an assessmentResult rather than
built by the caller: the result is the only place the values arrive separately.
"""

from __future__ import annotations

from helpers import get_expression_factory, get_score_for_item, parse_xml, spy_logger
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses

ITEM_IDENTIFIER = "ITM-MAPPING"


def item(response_declaration: str, map_expression: str) -> str:
    return f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test">
                {response_declaration}
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                <qti-response-processing>
                    <qti-set-outcome-value identifier="SCORE">{map_expression}</qti-set-outcome-value>
                </qti-response-processing>
            </qti-assessment-item>"""


def result(cardinality: str, base_type: str, *values: str) -> str:
    value_elements = "".join(f"<value>{value}</value>" for value in values)
    return f"""<assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="{ITEM_IDENTIFIER}" datestamp="2026-09-17T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="{cardinality}" baseType="{base_type}">
                            <candidateResponse>{value_elements}</candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>"""


def score(item_xml: str, result_xml: str) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())
    assessment_result = AssessmentResult(logger, parse_xml(result_xml))

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, ITEM_IDENTIFIER, "SCORE")


def mapped_item(cardinality: str) -> str:
    return item(
        f"""<qti-response-declaration identifier="RESPONSE" cardinality="{cardinality}" base-type="identifier">
                    <qti-mapping default-value="0">
                        <qti-map-entry map-key="A" mapped-value="1"/>
                        <qti-map-entry map-key="B" mapped-value="2"/>
                    </qti-mapping>
                </qti-response-declaration>""",
        '<qti-map-response identifier="RESPONSE"/>',
    )


def area_mapped_item(cardinality: str) -> str:
    return item(
        f"""<qti-response-declaration identifier="RESPONSE" cardinality="{cardinality}" base-type="point">
                    <qti-area-mapping default-value="0">
                        <qti-area-map-entry shape="circle" coords="100,100,15" mapped-value="1"/>
                        <qti-area-map-entry shape="rect" coords="200,200,300,300" mapped-value="2"/>
                    </qti-area-mapping>
                </qti-response-declaration>""",
        '<qti-map-response-point identifier="RESPONSE"/>',
    )


def test_map_response_maps_every_value_of_a_multiple_response() -> None:
    assert score(mapped_item("multiple"), result("multiple", "identifier", "A", "B")) == "3"


def test_map_response_maps_every_value_of_an_ordered_response() -> None:
    assert score(mapped_item("ordered"), result("ordered", "identifier", "A", "B")) == "3"


def test_map_response_falls_back_to_the_default_of_the_mapping_per_value() -> None:
    # B maps to 2, the unmapped C adds the default of 0
    assert score(mapped_item("multiple"), result("multiple", "identifier", "B", "C")) == "2"


def test_map_response_maps_a_single_response() -> None:
    assert score(mapped_item("single"), result("single", "identifier", "A")) == "1"


def test_map_response_point_maps_every_point_of_a_multiple_response() -> None:
    assert score(area_mapped_item("multiple"), result("multiple", "point", "100 105", "250 250")) == "3"


def test_map_response_point_maps_a_single_response() -> None:
    assert score(area_mapped_item("single"), result("single", "point", "100 105")) == "1"
