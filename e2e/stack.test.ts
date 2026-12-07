import assert from 'node:assert/strict';
import test from 'node:test';
import { assertLocal } from './stack.ts';

test('assertLocal accepts the loopback IPv4 address', () => {
  assert.doesNotThrow(() => assertLocal('http://127.0.0.1:54321'));
});

test('assertLocal accepts localhost', () => {
  assert.doesNotThrow(() => assertLocal('http://localhost:54321'));
});

test('assertLocal rejects a hosted Supabase URL', () => {
  assert.throws(() => assertLocal('https://kedoayeftbtugnuplaty.supabase.co'));
});
