"""Run: python -m unittest tools/magnify/test_magnify.py  (from the repo root, needs numpy only)."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import magnify as m  # noqa: E402


class MagnifyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.src = m.render_sample(90)

    def test_static_clip_unchanged(self):
        f = np.repeat(self.src[:1], 60, axis=0)
        out = m.magnify(f, 30, 1.5, 2.5, 20)
        self.assertLessEqual(int(np.abs(out.astype(int) - f.astype(int)).max()), 1)

    def test_gain_grows_with_alpha(self):
        g = [m.measure_gain(self.src, m.magnify(self.src, 30, 1.5, 2.5, a), 30, 2.0)["measuredGain"] for a in (4, 12)]
        self.assertGreater(g[1], g[0])
        self.assertGreater(g[0], 2)

    def test_out_of_band_not_amplified(self):
        out = m.magnify(self.src, 30, 6.0, 8.0, 20)
        gain = m.measure_gain(self.src, out, 30, 2.0)["measuredGain"]
        self.assertLess(gain, 1.5)

    def test_input_amplitude_matches_truth(self):
        a = m.measure_gain(self.src, self.src, 30, 2.0)["tipAmpInPx"]
        self.assertAlmostEqual(a, m.TRUE_TIP_AMP_PX * 0.85, delta=0.03)


if __name__ == "__main__":
    unittest.main()
