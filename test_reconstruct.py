"""Analytical checks for the segment map and the assembled curve."""

from math import pi
from pathlib import Path
import unittest

import numpy as np
from numpy.testing import assert_allclose

from reconstruct import load_segments, motion, reconstruct


class ReconstructionTests(unittest.TestCase):
    def test_straight_segment(self):
        rotation, step = motion(12, 0, 0)
        assert_allclose(rotation, np.eye(3))
        assert_allclose(step, [12, 0, 0])

    def test_quarter_circle(self):
        rotation, step = motion(10 * pi, .05, 0)
        assert_allclose(step, [20, 20, 0], atol=1e-13)
        assert_allclose(rotation[:, 0], [0, 1, 0], atol=1e-14)

    def test_helix_one_turn(self):
        # The axis of a constant segment in its local frame is (tau, 0, k).
        # Over one turn the transverse components cancel.
        for t in (-.04, .04):
            axis = np.array([t, 0, .03]) / .05
            h = 2 * pi / .05
            rotation, step = motion(h, .03, t)
            assert_allclose(rotation, np.eye(3), atol=1e-14)
            assert_allclose(step, h * axis[0] * axis, atol=1e-12)

    def test_small_angle(self):
        _, step = motion(1, 1e-10, 2e-10)
        assert_allclose(step, [1, 5e-11, 2e-20 / 6], rtol=1e-12, atol=0)

    def test_demo_boundaries_and_frame(self):
        segments = list(load_segments(Path(__file__).with_name("demo.csv")))
        sparse, frame = reconstruct(segments, samples=1)
        dense, other_frame = reconstruct(segments, samples=61)
        assert_allclose(dense[::61], sparse, atol=1e-12)
        assert_allclose(other_frame, frame, atol=1e-12)
        assert_allclose(sparse[-1, 1:], [-27.30619, 28, 5.47964], atol=5e-6)
        assert_allclose(frame[:, 0], [-.64, -.6, .48])
        assert_allclose(frame.T @ frame, np.eye(3), atol=1e-14)
        self.assertAlmostEqual(np.linalg.det(frame), 1)

    def test_rejects_invalid_data(self):
        for segment in [(0, 1, 1), (1, -1, 0), (1, 0, 1), (1, .5, np.nan)]:
            with self.subTest(segment=segment), self.assertRaises(ValueError):
                motion(*segment)
        with self.assertRaises(ValueError):
            reconstruct([])
        with self.assertRaises(ValueError):
            reconstruct([(1, 0, 0)], samples=0)


if __name__ == "__main__":
    unittest.main()
