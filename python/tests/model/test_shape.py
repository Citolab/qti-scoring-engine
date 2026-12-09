"""
Ported from typescript/test/model/shape.spec.ts.

These assert against hard-coded coordinates on purpose. Deriving the expected point from
get_center_point() makes the test agree with whatever the constructor parsed, which is how
a bug where the coords string was indexed character-by-character stayed hidden.
"""

from __future__ import annotations

import pytest

from helpers import get_default_response_processing_context
from qti_scoring_engine.core.model.shapes import Circle, Polygon, Rect
from qti_scoring_engine.core.model.types import Shape, to_shape
from qti_scoring_engine.core.processing.context import ProcessingContext

# the circle from the IMS select_point example: centre (102,113), radius 16.
CIRCLE_COORDS = "102,113,16"
# the first associableHotspot from the IMS graphic_gap_match example.
RECT_COORDS = "12,108,39,121"


def context() -> ProcessingContext:
    return get_default_response_processing_context(None)


@pytest.mark.parametrize(
    ("shape_string", "expected"),
    [
        ("rect", "rect"),
        ("circle", "circle"),
        ("poly", "poly"),
        ("ellipse", "ellipse"),
        ("default", "default"),
    ],
)
def test_shape_string_maps_to_shape(shape_string: str, expected: Shape) -> None:
    assert to_shape(shape_string) == expected


def test_circle_parses_its_coords() -> None:
    circle = Circle(CIRCLE_COORDS, context())
    center = circle.get_center_point()
    assert center.x == 102
    assert center.y == 113


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        ("102 113", True),  # the centre
        ("110 113", True),  # 8 right of centre, well within r=16
        ("118 113", True),  # exactly on the edge counts as inside
        ("113 124", True),  # diagonal, distance^2 = 242 < 256
        ("119 113", False),  # 17 right of centre, just outside
        ("113 125", False),  # diagonal, distance^2 = 265 > 256
        ("0 0", False),
    ],
)
def test_circle_is_inside(response: str, expected: bool) -> None:
    assert Circle(CIRCLE_COORDS, context()).is_inside(response) is expected


def test_rect_parses_its_coords_and_centres_between_the_corners() -> None:
    rect = Rect(RECT_COORDS, context())
    center = rect.get_center_point()
    assert center.x == 25.5
    assert center.y == 114.5


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        ("25 114", True),  # middle
        ("12 108", True),  # top-left corner is inside
        ("39 121", True),  # bottom-right corner is inside
        ("11 114", False),  # just left of the rect
        ("40 114", False),  # just right of the rect
        ("25 107", False),  # just above
        ("25 122", False),  # just below
        ("0 0", False),
    ],
)
def test_rect_is_inside(response: str, expected: bool) -> None:
    assert Rect(RECT_COORDS, context()).is_inside(response) is expected


def test_rect_accepts_corners_in_either_order() -> None:
    reversed_ = Rect("39,121,12,108", context())
    assert reversed_.is_inside("25 114") is True
    assert reversed_.is_inside("40 114") is False


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        ("50 50", True),
        ("5 5", True),  # inside the lower-left corner of the square
        ("150 50", False),
    ],
)
def test_polygon_is_inside(response: str, expected: bool) -> None:
    # a 0,0 - 100,100 square, closed as QTI writes it.
    polygon = Polygon("0,0,100,0,100,100,0,100,0,0", context())
    assert polygon.is_inside(response) is expected


def test_malformed_coords_are_reported_and_do_not_match() -> None:
    assert Circle("102,113", context()).is_inside("102 113") is False
    assert Rect("12,108,39", context()).is_inside("25 114") is False
    assert Circle("a,b,c", context()).is_inside("0 0") is False
