from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

from ..numbers import fround as f
from ..numbers import js_max, js_min, js_trim, try_parse_float
from .types import Shape

if TYPE_CHECKING:
    from ..processing.context import ProcessingContext


@dataclass
class PointF:
    """A point, as System.Drawing.PointF: both coordinates are C# floats."""

    x: float
    y: float


class ShapeRegion(Protocol):
    """An area of a qti-area-map-entry."""

    def is_inside(self, response: str) -> bool:
        """Used for scoring."""
        ...

    def get_center_point(self) -> PointF:
        """Used to test with."""
        ...


class Circle:
    """A circle: 'cx,cy,r'."""

    def __init__(self, coords: str, log_context: ProcessingContext) -> None:
        self._log_context = log_context
        self._cx = 0.0
        self._cy = 0.0
        self._r = 0.0
        self._is_valid = False
        splitted_coords = (coords or "").split(",")
        if len(splitted_coords) != 3:
            log_context.log_error(f"circle coords should contain 3 values: 'cx,cy,r', found: '{coords}'")
            return
        cx = try_parse_float(js_trim(splitted_coords[0]))
        cy = None if cx is None else try_parse_float(js_trim(splitted_coords[1]))
        r = None if cy is None else try_parse_float(js_trim(splitted_coords[2]))
        if cx is None or cy is None or r is None:
            log_context.log_error(f"circle coords could not be parsed to floats: '{coords}'")
            return
        self._cx = cx
        self._cy = cy
        self._r = r
        self._is_valid = True

    def get_center_point(self) -> PointF:
        return PointF(self._cx, self._cy)

    def is_inside(self, response: str) -> bool:
        if not self._is_valid:
            # an area we could not parse should never score, rather than collapse to a
            # zero-radius circle at the origin that happens to match the response '0 0'.
            return False
        pointer = get_points_from_response(response, self._log_context)
        if pointer is not None:
            # a point on the edge counts as inside, like an HTML image map hotspot.
            dx = f(self._cx - pointer.x)
            dy = f(self._cy - pointer.y)
            return f(f(dx * dx) + f(dy * dy)) <= f(self._r * self._r)
        return False


class Rect:
    """A rectangle: 'x1,y1,x2,y2'."""

    def __init__(self, coords: str, log_context: ProcessingContext) -> None:
        self._log_context = log_context
        self._x0 = 0.0
        self._y0 = 0.0
        self._x1 = 0.0
        self._y1 = 0.0
        self._is_valid = False
        splitted_coords = (coords or "").split(",")
        if len(splitted_coords) != 4:
            log_context.log_error(f"rect coords should contain 4 values: 'x1,y1,x2,y2', found: '{coords}'")
            return
        parsed: list[float] = []
        for coord in splitted_coords:
            value = try_parse_float(js_trim(coord))
            if value is None:
                log_context.log_error(f"rect coords could not be parsed to floats: '{coords}'")
                return
            parsed.append(value)
        x1, y1, x2, y2 = parsed
        # normalize so the corners are ordered, whichever way round they were written.
        self._x0 = js_min(x1, x2)
        self._y0 = js_min(y1, y2)
        self._x1 = js_max(x1, x2)
        self._y1 = js_max(y1, y2)
        self._is_valid = True

    def get_center_point(self) -> PointF:
        return PointF(f(f(self._x0 + self._x1) / 2), f(f(self._y0 + self._y1) / 2))

    def is_inside(self, response: str) -> bool:
        if not self._is_valid:
            # an area we could not parse should never score.
            return False
        pointer = get_points_from_response(response, self._log_context)
        if pointer is not None:
            # a point on the edge counts as inside, like an HTML image map hotspot.
            return self._x0 <= pointer.x <= self._x1 and self._y0 <= pointer.y <= self._y1
        return False


class Polygon:
    """A polygon: 'x1,y1,x2,y2,...'."""

    def __init__(self, coords: str, log_context: ProcessingContext) -> None:
        self._all_points: list[PointF] = []
        # Deviation from C#: None coords are read as empty instead of throwing.
        splitted_coords = (coords or "").split(",")
        if not self.is_even(len(splitted_coords)):
            log_context.log_error(
                "Unexpect number of point in coords, its should contain a x and y and therefor should be "
                "an even number"
            )
        index = 0
        # Deviation from C#: an odd number of coords made C# read past the end of the array and
        # throw; the last, incomplete point is skipped instead.
        while index + 1 < len(splitted_coords):
            points = get_points_from_response(
                f"{splitted_coords[index]} {splitted_coords[index + 1]}", log_context
            )
            if points is not None:
                self._all_points.append(points)
            index += 2
        self._log_context = log_context

    def get_center_point(self) -> PointF:
        """
        The centroid of the polygon. This does NOT work for a complex polygon. (0, 0) when
        something is wrong.
        """
        poly = self._all_points
        accumulated_area = 0.0
        center_x = 0.0
        center_y = 0.0
        j = len(poly) - 1
        for i in range(len(poly)):
            pi = poly[i]
            pj = poly[j]
            temp = f(f(pi.x * pj.y) - f(pj.x * pi.y))
            accumulated_area = f(accumulated_area + temp)
            center_x = f(center_x + f(f(pi.x + pj.x) * temp))
            center_y = f(center_y + f(f(pi.y + pj.y) * temp))
            j = i

        if abs(accumulated_area) < f(1e-7):
            return PointF(0, 0)  # Avoid division by zero

        accumulated_area = f(accumulated_area * 3)
        return PointF(f(center_x / accumulated_area), f(center_y / accumulated_area))

    def is_even(self, value: int) -> bool:
        return value % 2 == 0

    def is_inside(self, response: str) -> bool:
        point = get_points_from_response(response, self._log_context)
        if point is not None:
            return self.is_in_polygon(self._all_points, point)
        return False

    def is_in_polygon(self, poly: list[PointF], point: PointF) -> bool:
        coef = [
            f(f(f(point.y - poly[i].y) * f(p.x - poly[i].x)) - f(f(point.x - poly[i].x) * f(p.y - poly[i].y)))
            for i, p in enumerate(poly[1:])
        ]

        if any(c == 0 for c in coef):
            return True

        for i in range(1, len(coef)):  # noqa: SIM110 - as the TypeScript
            if f(coef[i] * coef[i - 1]) < 0:
                return False
        return True


def is_inside_region(
    coords: str,
    point_response: str | None,
    shape: Shape,
    ctx: ProcessingContext,
) -> bool:
    """Whether a point response ('x y') lies in the area of a shape."""
    if not point_response or not js_trim(point_response):
        return False
    splitted_points = point_response.split(" ")
    if len(splitted_points) != 2:
        ctx.log_error(
            "candidateResponse point should contain out of an x and y value separated by a space: '100 200'"
        )
        return False
    region: ShapeRegion | None = None

    if shape == "circle":
        region = Circle(coords, ctx)
    elif shape == "poly":
        region = Polygon(coords, ctx)
    elif shape == "rect":
        region = Rect(coords, ctx)
    elif shape == "ellipse":
        ctx.log_error("ellipse is deprecated, and scoring is not implemented")
    elif shape == "default":
        pass
    else:
        ctx.log_error("unsupported shape")
    if shape == "default":
        point = get_points_from_response(point_response, ctx)
        return point is not None  # default are all points
    if region is None:
        return False
    return region.is_inside(point_response)


def get_points_from_response(response: str | None, ctx: ProcessingContext) -> PointF | None:
    """The point of a point response ('x y'); None when it is empty or not a point."""
    if not response or not js_trim(response):
        return None
    splitted_points = response.split(" ")
    if len(splitted_points) != 2:
        ctx.log_error(f"Unexpected format of x,y values in response: {response}")
        return None
    x = try_parse_float(splitted_points[0])
    if x is not None:
        y = try_parse_float(splitted_points[1])
        if y is not None:
            return PointF(x, y)
        ctx.log_error(f"Cannot convert {splitted_points[1]} to y value of type float")
    else:
        ctx.log_error(f"Cannot convert {splitted_points[0]} to x value of type float")
    return None
