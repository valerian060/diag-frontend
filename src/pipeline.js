/**
 * Create initial pipeline tracking state for an assistant response.
 */
export function createPipelineState(now = performance.now()) {
  return {
    startedAt: now,
    endedAt: null,
    isStreaming: true,
    stages: [],
  };
}

/**
 * Mark any currently running stage as done at `now` and append a new running stage.
 */
export function advancePipelineStage(pipeline, { node, label }, now = performance.now()) {
  const base = pipeline ?? createPipelineState(now);
  const updatedStages = base.stages.map((stage) => (
    stage.status === 'running'
      ? { ...stage, status: 'done', endedAt: now }
      : stage
  ));

  return {
    ...base,
    stages: [
      ...updatedStages,
      {
        node,
        label: label || node,
        startedAt: now,
        endedAt: null,
        status: 'running',
      },
    ],
  };
}

/**
 * Mark any remaining running stage as done and finalize the pipeline timer.
 */
export function finishPipeline(pipeline, now = performance.now()) {
  if (!pipeline) return null;

  return {
    ...pipeline,
    endedAt: pipeline.endedAt ?? now,
    isStreaming: false,
    stages: pipeline.stages.map((stage) => (
      stage.status === 'running'
        ? { ...stage, status: 'done', endedAt: now }
        : stage
    )),
  };
}

/**
 * Compute elapsed milliseconds for a single stage.
 */
export function getStageDurationMs(stage, now = performance.now()) {
  return Math.max(0, (stage.endedAt ?? now) - stage.startedAt);
}

/**
 * Compute total elapsed milliseconds for the pipeline.
 */
export function getTotalDurationMs(pipeline, now = performance.now()) {
  return Math.max(0, (pipeline.endedAt ?? now) - pipeline.startedAt);
}

/**
 * Format a millisecond duration as tenths of a second (e.g. `1.4s`).
 */
export function formatDurationSeconds(ms) {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}
