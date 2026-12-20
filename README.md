# From curvature to a 3D centerline

Where does a fiber end if it bends through two quarter circles and then twists out of the plane? This Python example reconstructs the curve from the length, curvature and torsion of each segment using the Frenet–Serret equations.

![Top and side views of two planar arcs followed by a helical arc](projection.png)

The first two arcs overlap in the side view. The final arc lifts the tip **5.48 mm** above the original plane. The vertical scale in the side view is expanded to show that rise.

## Run the example

Use Python 3.10 or newer in a virtual environment.

```sh
python -m pip install -r requirements.txt
python reconstruct.py demo.csv --samples 40
python -m unittest -v
```

The example writes 121 rows to `centerline.csv`. Each row contains arc length and position in the order `s,x,y,z`. The first row is the origin. The expected tip position is **(−27.30619, 28.00000, 5.47964) mm** and the unit tangent is **(−0.64, −0.60, 0.48)**.

To recreate the figure, install Matplotlib with `python -m pip install matplotlib`, then run `python plot_demo.py`.

## Supply a different curve

Use the same column order as [demo.csv](demo.csv). Keep the length units consistent throughout the file.

| Column | Meaning | Example units |
| --- | --- | --- |
| `length` | Positive segment length | mm |
| `curvature` | Nonnegative bending curvature | mm⁻¹ |
| `torsion` | Signed geometric torsion | mm⁻¹ |

For a straight segment, enter zero for both curvature and torsion. The frame keeps its previous orientation. Run `python reconstruct.py input.csv -o path.csv` to select a different output file.

## How it works

The initial tangent, normal and binormal point along the positive x, y and z axes. They form the columns of the frame $F$. With curvature $\kappa$ and torsion $\tau$ held constant on a segment,

$$
A = \begin{bmatrix}
0 & -\kappa & 0 \\
\kappa & 0 & -\tau \\
0 & \tau & 0
\end{bmatrix},
\qquad F'(s)=F(s) A, \qquad r'(s)=F(s)e_1.
$$

The code evaluates the matrix exponential and its integral in closed form using $A^3=-(\kappa^2+\tau^2)A$. A Taylor expansion handles small angles. Every sample starts from the same segment boundary pose, so changing the sample count affects the plotted resolution while preserving the tip position.

This is a synthetic forward model. It assumes a continuous frame at segment boundaries and known geometric torsion. It does not estimate curvature or twist from optical measurements.
