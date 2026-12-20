"""Reconstruct a centerline from piecewise constant curvature and torsion."""

import argparse
import csv
from math import cos, hypot, isfinite, sin
from pathlib import Path

import numpy as np


def motion(length, curvature, torsion):
    """Return the relative rotation and local displacement of one segment.

    The frame columns are the tangent, normal and binormal. A straight
    segment has a transported normal and binormal, with no imposed twist.
    """
    h, k, t = length, curvature, torsion
    if not all(map(isfinite, (h, k, t))) or h <= 0 or k < 0:
        raise ValueError("expected finite length > 0, curvature >= 0 and torsion")
    if k == 0:
        if t != 0:
            raise ValueError("use zero torsion on straight segments")
        return np.eye(3), np.array([h, 0.0, 0.0])

    angle = h * hypot(k, t)
    if not isfinite(angle):
        raise ValueError("segment angle exceeds floating-point range")
    # Scale the generator first so only the dimensionless angle enters
    # the series. Evaluate near zero without subtracting nearly equal terms.
    K = h * np.array([[0, -k, 0], [k, 0, -t], [0, t, 0]], dtype=float)
    if angle < 0.01:
        z = angle * angle
        a = 1 - z / 6 + z * z / 120
        b = 0.5 - z / 24 + z * z / 720
        c = 1 / 6 - z / 120 + z * z / 5040
    else:
        a = sin(angle) / angle
        b = 2 * (sin(angle / 2) / angle) ** 2
        c = (1 - a) / angle / angle

    K2 = K @ K
    rotation = np.eye(3) + a * K + b * K2
    offset = h * (np.eye(3) + b * K + c * K2)[:, 0]
    return rotation, offset


def reconstruct(segments, samples=40):
    """Return rows [arc length, x, y, z] including the origin, and the tip frame."""
    if not isinstance(samples, int) or samples < 1:
        raise ValueError("samples must be a positive integer")
    frame = np.eye(3)
    point = np.zeros(3)
    arc = 0.0
    rows = [[arc, *point]]
    for h, k, t in segments:
        # Every sample uses the segment's starting pose. Increasing the
        # plotting resolution therefore leaves all boundary poses unchanged.
        for i in range(1, samples + 1):
            u = h * (i / samples)
            rotation, offset = motion(u, k, t)
            end = point + frame @ offset
            rows.append([arc + u, *end])
        point = end
        frame = frame @ rotation
        arc += h
    if len(rows) == 1:
        raise ValueError("no segments to reconstruct")
    return np.array(rows), frame


def load_segments(path):
    """Read a CSV with ordered columns length,curvature,torsion."""
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        if next(reader, None) != ["length", "curvature", "torsion"]:
            raise ValueError("expected CSV header length,curvature,torsion")
        for row in reader:
            if not row:
                continue
            try:
                h, k, t = map(float, row)
                motion(h, k, t)
            except ValueError as exc:
                raise ValueError(f"line {reader.line_num}: {exc}") from exc
            yield h, k, t


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="segment CSV")
    parser.add_argument("-o", "--output", type=Path, default=Path("centerline.csv"))
    parser.add_argument("--samples", type=int, default=40, help="points per segment")
    args = parser.parse_args()
    try:
        if args.input.resolve() == args.output.resolve():
            raise ValueError("choose an output different from the input")
        points, frame = reconstruct(load_segments(args.input), args.samples)
        np.savetxt(args.output, points, delimiter=",", header="s,x,y,z",
                   comments="", fmt="%.15g")
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    print(f"{len(points)} points written to {args.output}")
    print("Tip position:", np.round(points[-1, 1:], 5))
    print("Tip tangent: ", np.round(frame[:, 0], 5))


if __name__ == "__main__":
    main()
