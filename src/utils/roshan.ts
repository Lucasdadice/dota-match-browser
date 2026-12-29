/** One parser row: [game second, x, y, alive 1/0], each time Roshan dies, respawns or moves. */
export type RoshanRow = [number, number, number, 0 | 1]
