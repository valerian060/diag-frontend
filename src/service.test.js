import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForService } from './service.js';

test('waitForService returns when the health check succeeds', async () => {
  let attempts = 0;

  const isReady = await waitForService(async () => {
    attempts += 1;
    return true;
  });

  assert.equal(isReady, true);
  assert.equal(attempts, 1);
});

test('waitForService retries failed health checks until one succeeds', async () => {
  let attempts = 0;

  const isReady = await waitForService(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error('Backend is waking up.');
    return true;
  }, { pollIntervalMs: 0 });

  assert.equal(isReady, true);
  assert.equal(attempts, 2);
});

test('waitForService returns false when the wake-up window expires', async () => {
  let attempts = 0;

  const isReady = await waitForService(async () => {
    attempts += 1;
    return false;
  }, { timeoutMs: 10, pollIntervalMs: 0 });

  assert.equal(isReady, false);
  assert.ok(attempts > 0);
});
