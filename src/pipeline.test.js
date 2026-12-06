import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advancePipelineStage,
  createPipelineState,
  finishPipeline,
  formatDurationSeconds,
  getStageDurationMs,
  getTotalDurationMs,
} from './pipeline.js';

test('advancePipelineStage closes previous running stage and appends new running stage', () => {
  let pipeline = createPipelineState(1000);
  pipeline = advancePipelineStage(pipeline, {
    node: 'gatekeeper',
    label: 'Evaluating query & domain...',
  }, 1100);

  assert.equal(pipeline.stages.length, 1);
  assert.equal(pipeline.stages[0].status, 'running');
  assert.equal(pipeline.stages[0].startedAt, 1100);

  pipeline = advancePipelineStage(pipeline, {
    node: 'rewrite_query',
    label: 'Searching knowledge base...',
  }, 1900);

  assert.equal(pipeline.stages.length, 2);
  assert.deepEqual(pipeline.stages[0], {
    node: 'gatekeeper',
    label: 'Evaluating query & domain...',
    startedAt: 1100,
    endedAt: 1900,
    status: 'done',
  });
  assert.equal(pipeline.stages[1].status, 'running');
  assert.equal(getStageDurationMs(pipeline.stages[0]), 800);
  assert.equal(formatDurationSeconds(getStageDurationMs(pipeline.stages[0])), '0.8s');
});

test('finishPipeline finalizes active stage and total elapsed time', () => {
  let pipeline = createPipelineState(2000);
  pipeline = advancePipelineStage(pipeline, { node: 'diagnoser', label: 'Diagnosing...' }, 2200);
  pipeline = finishPipeline(pipeline, 6800);

  assert.equal(pipeline.isStreaming, false);
  assert.equal(pipeline.endedAt, 6800);
  assert.equal(pipeline.stages[0].status, 'done');
  assert.equal(pipeline.stages[0].endedAt, 6800);
  assert.equal(formatDurationSeconds(getTotalDurationMs(pipeline)), '4.8s');
});
