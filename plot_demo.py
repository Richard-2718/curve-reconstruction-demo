"""Render the synthetic example for the README. Requires Matplotlib."""

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from reconstruct import load_segments, reconstruct

ROOT = Path(__file__).resolve().parent
COLORS = ["#1287BE", "#E4AA14", "#852843"]


def main():
    rows, _ = reconstruct(load_segments(ROOT / "demo.csv"), samples=80)
    _, x, y, z = rows.T
    plt.rcParams.update({"font.family": ["serif"],
                         "font.serif": ["Times New Roman", "DejaVu Serif"],
                         "font.size": 13})
    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.9))
    fig.subplots_adjust(left=.075, right=.975, top=.86, bottom=.19, wspace=.23)
    for ax, vertical, title, label in zip(
        axes, (y, z), ("Top view", "Side view"), ("y  (mm)", "z  (mm)")
    ):
        ax.set_title(title, loc="left", fontweight="bold", pad=12)
        ax.set(xlabel="x  (mm)", ylabel=label, xlim=(-34, 26))
        ax.spines[["top", "right"]].set_visible(False)
        ax.grid(True, color="#DCE4E9", linewidth=.65)
        ax.set_axisbelow(True)
        for i, color in enumerate(COLORS):
            sl = slice(i * 80, (i + 1) * 80 + 1)
            ax.plot(x[sl], vertical[sl], color=color, linewidth=3.2,
                    solid_capstyle="round")
        ax.scatter(x[::80], vertical[::80], s=36, c="white",
                   edgecolors="black", zorder=4)
        ax.annotate("Base", (0, 0), (6, 8), textcoords="offset points")
        ax.annotate("Tip", (x[-1], vertical[-1]), ((4, -17) if label.startswith("y") else (6, 7)),
                    textcoords="offset points")
    axes[0].set(ylim=(-4, 45), yticks=np.arange(0, 41, 10))
    axes[1].set(ylim=(-.7, 7), yticks=np.arange(0, 7, 1))
    fig.legend(axes[0].lines, ["First arc", "Second arc", "Helical arc"],
               loc="lower center", frameon=False, ncol=3)
    fig.savefig(ROOT / "projection.png", dpi=135, facecolor="white",
                metadata={"Title": "Orthographic views of a three-segment centerline",
                          "Software": None})
    plt.close(fig)


if __name__ == "__main__":
    main()
