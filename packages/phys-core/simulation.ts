// Two 1 kg bodies on a frictionless ground. Restart from the initial state on every replay.
export function slideSimulation(
  initialSpeed: number,
  friction: number,
  end: number,
) {
  const dt = 1 / 30,
    steps = Math.round(end / dt),
    samples = [{ t: 0, board: 0, block: 0 }]
  let boardV = initialSpeed,
    blockV = 0,
    board = 0,
    block = 0
  for (let i = 1; i <= steps; i++) {
    const impulse = Math.min(friction * 9.8 * dt, (boardV - blockV) / 2)
    boardV -= impulse
    blockV += impulse
    board += boardV * dt
    block += blockV * dt
    samples.push({ t: i * dt, board, block })
  }
  return samples
}
