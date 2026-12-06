import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getPlayerStanding } from './player-standing'

const participants = [
  { id: 'a', nickname: 'Amy' },
  { id: 'b', nickname: 'Ben' },
  { id: 'c', nickname: 'Cal' },
]

test('tied scores share a rank', () => {
  const standing = getPlayerStanding(
    participants,
    new Map([
      ['a', 400],
      ['b', 400],
      ['c', 100],
    ]),
    new Map(),
    'b'
  )

  assert.equal(standing?.rank, 1)
  assert.equal(standing?.playerCount, 3)
})

test('a player who did not answer has total zero and ranks after scorers', () => {
  const standing = getPlayerStanding(
    participants,
    [{ participant_id: 'a', total_score: 200 }],
    new Map([['a', 200]]),
    'c'
  )

  assert.deepEqual(standing, {
    questionPoints: 0,
    total: 0,
    rank: 2,
    playerCount: 3,
    change: 0,
  })
})

test('first question has no rank movement when everyone was previously tied', () => {
  const standing = getPlayerStanding(
    participants,
    new Map([
      ['a', 300],
      ['b', 100],
      ['c', 0],
    ]),
    new Map([
      ['a', 300],
      ['b', 100],
    ]),
    'a'
  )

  assert.equal(standing?.change, 0)
})

test('reports rank movement up and down', () => {
  const totals = new Map([
    ['a', 100],
    ['b', 300],
    ['c', 200],
  ])
  const points = new Map([
    ['b', 300],
  ])

  assert.equal(getPlayerStanding(participants, totals, points, 'b')?.change, 2)
  assert.equal(getPlayerStanding(participants, totals, points, 'a')?.change, -1)
})

test('returns null when the player is not in the participants', () => {
  assert.equal(getPlayerStanding(participants, new Map(), new Map(), 'missing'), null)
})
