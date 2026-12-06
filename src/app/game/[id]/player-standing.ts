import { ScoreRow, buildScoreboard } from '../../host/game/[id]/scoreboard-rank'

export type PlayerParticipant = { id: string; nickname: string }
export type PlayerTotal = { participant_id: string | null; total_score: number | null }
export type PlayerStanding = {
  questionPoints: number
  total: number
  rank: number
  playerCount: number
  change: number
}

type Totals = ReadonlyMap<string, number> | readonly PlayerTotal[]
type QuestionPoints = ReadonlyMap<string, number>

const asMap = (values: Totals): ReadonlyMap<string, number> => {
  if (!Array.isArray(values)) return values as ReadonlyMap<string, number>
  return new Map(
    (values as readonly PlayerTotal[])
      .filter((value) => value.participant_id !== null)
      .map((value) => [value.participant_id!, value.total_score ?? 0])
  )
}

export function getPlayerStanding(
  participants: readonly PlayerParticipant[],
  totals: Totals,
  questionPointsByParticipant: QuestionPoints,
  playerId: string
): PlayerStanding | null {
  if (!participants.some((participant) => participant.id === playerId)) return null

  const totalByParticipant = asMap(totals)
  const pointsByParticipant = questionPointsByParticipant
  const rows: ScoreRow[] = participants.map((participant) => {
    const total = totalByParticipant.get(participant.id) ?? 0
    return {
      participantId: participant.id,
      nickname: participant.nickname,
      total,
      previousTotal: total - (pointsByParticipant.get(participant.id) ?? 0),
    }
  })
  const row = buildScoreboard(rows, rows.length).find(
    (standing) => standing.participantId === playerId
  )
  if (!row) return null

  return {
    questionPoints: pointsByParticipant.get(playerId) ?? 0,
    total: row.total,
    rank: row.rank,
    playerCount: rows.length,
    change: row.change,
  }
}
