import { useState } from 'react';
import {
  formatDurationSeconds,
  getStageDurationMs,
  getTotalDurationMs,
} from './pipeline.js';

function CheckIcon() {
  return (
    <svg className="pipeline-check-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronIcon({ isExpanded }) {
  return (
    <svg
      className={`pipeline-chevron${isExpanded ? ' is-expanded' : ''}`}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="m4.5 6 3.5 4 3.5-4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Compact collapsible pipeline progress stepper rendered above an assistant
 * response, showing live stage timings while streaming and a summary pill once done.
 */
export default function PipelineProgress({ pipeline, now }) {
  const [isExpanded, setIsExpanded] = useState(Boolean(pipeline?.isStreaming));
  const [wasStreaming, setWasStreaming] = useState(Boolean(pipeline?.isStreaming));

  if (!pipeline) return null;

  if (pipeline.isStreaming !== wasStreaming) {
    setWasStreaming(pipeline.isStreaming);
    setIsExpanded(Boolean(pipeline.isStreaming));
  }

  const effectiveNow = pipeline.endedAt ?? now;
  const totalLabel = formatDurationSeconds(getTotalDurationMs(pipeline, effectiveNow));
  const stepCount = pipeline.stages.length;
  const summaryText = stepCount > 0
    ? `Completed in ${totalLabel} · ${stepCount} ${stepCount === 1 ? 'step' : 'steps'}`
    : `Completed in ${totalLabel}`;

  if (!pipeline.isStreaming && !isExpanded) {
    return (
      <button
        type="button"
        className="pipeline-pill"
        aria-expanded={false}
        onClick={() => setIsExpanded(true)}
      >
        <CheckIcon />
        <span>{summaryText}</span>
        <ChevronIcon isExpanded={false} />
      </button>
    );
  }

  return (
    <div className="pipeline-card" aria-label="Pipeline Progress">
      <button
        type="button"
        className="pipeline-header"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((open) => !open)}
      >
        <span className="pipeline-header-left">
          {pipeline.isStreaming ? (
            <span className="pipeline-pulse-dot" aria-hidden="true" />
          ) : (
            <CheckIcon />
          )}
          <span className="pipeline-header-title">
            {pipeline.isStreaming ? 'Pipeline Progress' : summaryText}
          </span>
        </span>
        <span className="pipeline-header-right">
          {pipeline.isStreaming && (
            <span className="pipeline-total">Total: {totalLabel}</span>
          )}
          <ChevronIcon isExpanded />
        </span>
      </button>

      {isExpanded && (
        <ul className="pipeline-stages">
          {stepCount === 0 && pipeline.isStreaming ? (
            <li className="pipeline-stage is-running">
              <span className="pipeline-stage-status">
                <span className="pipeline-pulse-dot" aria-hidden="true" />
                <span className="pipeline-stage-label">Starting...</span>
              </span>
              <span className="pipeline-stage-time">{totalLabel}</span>
            </li>
          ) : (
            pipeline.stages.map((stage, index) => {
              const isRunning = stage.status === 'running';
              const stageTime = formatDurationSeconds(getStageDurationMs(stage, effectiveNow));
              return (
                <li
                  key={`${stage.node}-${index}`}
                  className={`pipeline-stage ${isRunning ? 'is-running' : 'is-done'}`}
                >
                  <span className="pipeline-stage-status">
                    {isRunning ? (
                      <span className="pipeline-pulse-dot" aria-hidden="true" />
                    ) : (
                      <CheckIcon />
                    )}
                    <span className="pipeline-stage-label">{stage.label}</span>
                  </span>
                  <span className="pipeline-stage-time">{stageTime}</span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
