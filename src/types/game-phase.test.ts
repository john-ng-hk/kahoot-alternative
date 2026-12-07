import assert from 'node:assert/strict'
import test from 'node:test'
import { laterPhase } from './game-phase'

test('accepts forward phase moves', () => {
  assert.equal(laterPhase('lobby', 'quiz'), 'quiz')
  assert.equal(laterPhase('lobby', 'result'), 'result')
  assert.equal(laterPhase('quiz', 'result'), 'result')
})

test('rejects backward phase moves', () => {
  assert.equal(laterPhase('result', 'quiz'), 'result')
  assert.equal(laterPhase('quiz', 'lobby'), 'quiz')
})

test('keeps the current phase when phases match', () => {
  assert.equal(laterPhase('quiz', 'quiz'), 'quiz')
})

test('keeps the current phase when the incoming value is unknown', () => {
  assert.equal(laterPhase('quiz', 'unknown'), 'quiz')
  assert.equal(laterPhase('invalid' as 'lobby', 'result'), 'invalid')
})
