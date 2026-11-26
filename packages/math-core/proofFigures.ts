// Coordinates throughout use x/y in the base plane and z for height.
export type ProofPoint = [number, number] | [number, number, number]
type Shape =
  | { kind: 'line' | 'face'; points: ProofPoint[]; dashed: boolean }
  | { kind: 'point'; points: [ProofPoint]; label: string }

export function proofFigure(model: string) {
  const layers: Shape[][] = []
  let spatial = false
  const add = (step: number, mark: Shape) => (layers[step] ??= []).push(mark)
  const path = (s: number, points: ProofPoint[], dashed = false) =>
    add(s, { kind: 'line', points, dashed })
  const face = (s: number, ...points: ProofPoint[]) =>
    add(s, { kind: 'face', points, dashed: false })
  const dot = (s: number, label: string, p: ProofPoint) =>
    add(s, { kind: 'point', points: [p], label })
  const curve = (fn: (t: number) => ProofPoint, stop = 2 * Math.PI) =>
    Array.from({ length: 73 }, (_, i) => fn((i * stop) / 72))
  const ring = (radius: number, z: number) =>
    curve((t) => [radius * Math.cos(t), radius * Math.sin(t), z])
  switch (model) {
    case 'slope': {
      const a: ProofPoint = [0, 0],
        b: ProofPoint = [4, 2],
        c: ProofPoint = [4, 0]
      path(0, [a, c, b])
      dot(0, 'A', a)
      dot(0, 'B', b)
      dot(0, 'C', c)
      path(
        1,
        [
          [0, 0],
          [2, 0],
          [2, 1],
          [0, 0],
        ],
        true,
      )
      path(1, [a, b])
      face(2, a, c, b)
      dot(2, 'Δx', [2, 0])
      dot(2, 'Δy', [4, 1])
      break
    }
    case 'circle': {
      const o: ProofPoint = [0, 0],
        p: ProofPoint = [1.6, 1.2],
        h: ProofPoint = [1.6, 0]
      path(0, [o, p])
      dot(0, 'O', o)
      dot(0, 'P', p)
      path(1, [o, h, p], true)
      face(1, o, h, p)
      path(
        2,
        curve((t) => [2 * Math.cos(t), 2 * Math.sin(t)]),
      )
      break
    }
    case 'parabola': {
      const p: ProofPoint = [1, 2],
        h: ProofPoint = [-1, 2],
        f: ProofPoint = [1, 0]
      path(0, [
        [-1, -2.6],
        [-1, 2.6],
      ])
      path(0, [p, h])
      dot(0, 'H', h)
      dot(0, 'P', p)
      path(1, [p, f])
      dot(1, 'F', f)
      path(
        2,
        curve((t) => [(t - 2.6) ** 2 / 4, t - 2.6], 5.2),
      )
      dot(2, 'O', [0, 0])
      break
    }
    case 'bisector': {
      const a: ProofPoint = [-2, 0],
        b: ProofPoint = [2, 0],
        p: ProofPoint = [0, 1.7]
      path(0, [a, p, b, a])
      dot(0, 'A', a)
      dot(0, 'B', b)
      dot(0, 'P', p)
      path(
        1,
        [
          [0, -2.1],
          [0, 2.1],
        ],
        true,
      )
      dot(1, 'O', [0, 0])
      const q: ProofPoint = [0, -1.3]
      path(2, [a, q, b])
      dot(2, 'Q', q)
      break
    }
    case 'cosine': {
      const a: ProofPoint = [0, 0],
        b: ProofPoint = [3.8, 0],
        c: ProofPoint = [1, 2.2],
        h: ProofPoint = [1, 0]
      path(0, [b, a, c])
      dot(0, 'A', a)
      dot(0, 'B', b)
      dot(0, 'C', c)
      path(1, [c, h, b], true)
      dot(1, 'H', h)
      face(2, b, h, c)
      path(2, [b, c])
      break
    }
    case 'distance3': {
      spatial = true
      const a: ProofPoint = [0, 0, 0],
        h: ProofPoint = [3, 2, 0],
        b: ProofPoint = [3, 2, 2.5]
      path(0, [a, [3, 0, 0], h, a])
      dot(0, 'A', a)
      dot(0, 'H', h)
      path(1, [h, b], true)
      dot(1, 'B', b)
      face(2, a, h, b)
      path(2, [a, b])
      break
    }
    case 'plane': {
      spatial = true
      const a: ProofPoint = [-1.4, -0.5, 0],
        b: ProofPoint = [1, -0.5, 0],
        c: ProofPoint = [0.45, 1, 0]
      path(0, [a, b])
      dot(0, 'A', a)
      dot(0, 'B', b)
      dot(0, 'C', c)
      face(1, [-2, -1.5, 0], [2, -1.5, 0], [2, 1.6, 0], [-2, 1.6, 0])
      path(2, [
        [-2, -0.5, 0],
        [2, -0.5, 0],
      ])
      path(2, [a, c, b], true)
      break
    }
    case 'cone': {
      spatial = true
      const apex: ProofPoint = [0, 0, 0]
      path(0, ring(2, 3))
      path(0, [[-2, 0, 3], apex, [2, 0, 3]])
      path(0, [apex, [0, 0, 3]], true)
      dot(0, '顶点', apex)
      face(1, ...ring(1, 1.5))
      path(1, [
        [0, 0, 1.5],
        [1, 0, 1.5],
      ])
      // The square has area pi*r² at every height.
      const half = Math.sqrt(Math.PI),
        offset = 4.5
      for (const [z, h] of [
        [3, half],
        [1.5, half / 2],
      ]) {
        const square: ProofPoint[] = [
          [offset - h, -h, z],
          [offset + h, -h, z],
          [offset + h, h, z],
          [offset - h, h, z],
        ]
        if (z === 3) {
          path(2, [...square, square[0]])
          for (const p of square) path(2, [[offset, 0, 0], p])
        } else face(2, ...square)
      }
      break
    }
    case 'prism': {
      spatial = true
      const a: ProofPoint = [0, 0, 0],
        b: ProofPoint = [3, 0, 0],
        c: ProofPoint = [0.6, 2, 0]
      const d: ProofPoint = [0, 0, 2],
        e: ProofPoint = [3, 0, 2],
        f: ProofPoint = [0.6, 2, 2]
      path(0, [a, b, c, a, d, e, f, d])
      path(0, [b, e])
      path(0, [c, f])
      path(0, [a, f, b])
      path(0, [a, e], true)
      for (const [label, p] of [
        ['A', a],
        ['B', b],
        ['C', c],
        ['A′', d],
        ['B′', e],
        ['C′', f],
      ] as const)
        dot(0, label, p)
      face(1, b, c, f)
      face(1, b, f, e)
      face(2, a, b, e)
      face(2, a, e, d)
      face(3, a, b, c)
      path(3, [c, f], true)
      break
    }
    case 'hemisphere': {
      spatial = true
      const r = 1.4,
        z = 0.84,
        disk = Math.sqrt(r * r - z * z),
        offset = 3.6
      path(0, ring(r, 0))
      for (const angle of [0, Math.PI / 2])
        path(
          0,
          curve(
            (t) => [
              r * Math.cos(t) * Math.cos(angle),
              r * Math.cos(t) * Math.sin(angle),
              r * Math.sin(t),
            ],
            Math.PI,
          ),
        )
      face(0, ...ring(disk, z))
      path(
        0,
        [
          [0, 0, 0],
          [0, 0, z],
          [disk, 0, z],
          [0, 0, 0],
        ],
        true,
      )
      for (const h of [0, r])
        path(
          1,
          ring(r, h).map(([x, y]) => [offset + x, y, h]),
        )
      for (const x of [-r, r])
        path(1, [
          [offset + x, 0, 0],
          [offset + x, 0, r],
          [offset, 0, 0],
        ])
      for (const radius of [r, z])
        path(
          1,
          ring(radius, z).map(([x, y]) => [offset + x, y, z]),
        )
      path(
        2,
        [
          [disk, 0, z],
          [offset - r, 0, z],
        ],
        true,
      )
      dot(2, '同高截面', [offset / 2, 0, z])
      break
    }
    case 'lineplane': {
      spatial = true
      const a: ProofPoint = [-1.6, 0, 0],
        b: ProofPoint = [1.6, 0, 0]
      face(0, [-2, -1, 0], [2, -1, 0], [2, 1, 0], [-2, 1, 0])
      face(0, [-2, 0, 0], [2, 0, 0], [2, 0, 1.6], [-2, 0, 1.6])
      path(1, [a, b])
      dot(1, 'm', b)
      path(2, [
        [-1.6, 0, 1.1],
        [1.6, 0, 1.1],
      ])
      dot(2, 'l', [1.6, 0, 1.1])
      break
    }
    case 'sphere': {
      spatial = true
      const p: ProofPoint = [2, 1, 1.4],
        q: ProofPoint = [-2, -1, -1.4]
      for (const z of [-1.4, 1.4])
        path(0, [
          [-2, -1, z],
          [2, -1, z],
          [2, 1, z],
          [-2, 1, z],
          [-2, -1, z],
        ])
      for (const x of [-2, 2])
        for (const y of [-1, 1])
          path(0, [
            [x, y, -1.4],
            [x, y, 1.4],
          ])
      dot(0, 'O', [0, 0, 0])
      dot(0, 'P', p)
      path(1, [[0, 0, 0], p])
      path(1, [[0, 0, 0], q], true)
      const r = Math.hypot(...p)
      path(2, ring(r, 0), true)
      path(
        2,
        curve((t) => [r * Math.cos(t), 0, r * Math.sin(t)]),
        true,
      )
      path(2, [p, q])
      break
    }
    case 'dihedral': {
      spatial = true
      // The common edge is the x axis. The two inward rays form an obtuse angle.
      const ray = [-0.6, 1.4] as const
      face(0, [-2, 0, 0], [2, 0, 0], [2, 1.8, 0], [-2, 1.8, 0])
      face(0, [-2, 0, 0], [2, 0, 0], [2, ray[0], ray[1]], [-2, ray[0], ray[1]])
      face(0, [0, -1, -0.2], [0, 2, -0.2], [0, 2, 1.7], [0, -1, 1.7])
      dot(0, 'O', [0, 0, 0])
      path(1, [
        [0, 1.6, 0],
        [0, 0, 0],
        [0, ...ray],
      ])
      dot(1, 'A', [0, 1.6, 0])
      dot(1, 'B', [0, ...ray])
      path(
        2,
        [
          [1, 1.6, 0],
          [1, 0, 0],
          [1, ...ray],
        ],
        true,
      )
      path(
        2,
        curve(
          (t) => [0, 0.55 * Math.cos(t), 0.55 * Math.sin(t)],
          Math.atan2(ray[1], ray[0]),
        ),
      )
      break
    }
    case 'section': {
      spatial = true
      const a: ProofPoint = [1.5, 0, 0],
        b: ProofPoint = [0, 1.5, 0],
        c: ProofPoint = [0, 0, 1.5]
      for (const z of [0, 2])
        path(
          0,
          [
            [0, 0, z],
            [2, 0, z],
            [2, 2, z],
            [0, 2, z],
            [0, 0, z],
          ],
          true,
        )
      for (const x of [0, 2])
        for (const y of [0, 2])
          path(
            0,
            [
              [x, y, 0],
              [x, y, 2],
            ],
            true,
          )
      dot(0, 'A', a)
      dot(0, 'B', b)
      dot(0, 'C', c)
      path(1, [a, b, c, a])
      face(2, a, b, c)
      path(2, [c, [0.75, 0.75, 0]], true)
      break
    }
    default:
      throw Error('未知推导图：' + model)
  }
  return { spatial, layers }
}
