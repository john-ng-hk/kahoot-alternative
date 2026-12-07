export type GamePhase = 'lobby' | 'quiz' | 'result'

const phaseOrder: GamePhase[] = ['lobby', 'quiz', 'result']

export function laterPhase(current: GamePhase, incoming: unknown): GamePhase {
  if (!phaseOrder.includes(current)) return current
  if (!phaseOrder.includes(incoming as GamePhase)) return current

  return phaseOrder.indexOf(incoming as GamePhase) > phaseOrder.indexOf(current)
    ? (incoming as GamePhase)
    : current
}
