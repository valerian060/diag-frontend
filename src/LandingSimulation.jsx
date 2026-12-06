import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import ChecklistCard from './ChecklistCard.jsx';
import PipelineProgress from './PipelineProgress.jsx';
import { formatChecklistDisplay } from './checklist.js';

const SCENARIOS = [
  {
    id: 'cnn-fast-path',
    label: 'CNN + Knowledge Base',
    badge: 'Low token cost',
    userPrompt: 'Water flow dropped right after I replaced the filter.',
    pipeline: {
      startedAt: 0,
      endedAt: 1800,
      isStreaming: false,
      stages: [
        { node: 'gatekeeper', label: 'Evaluating query & domain...', startedAt: 0, endedAt: 200, status: 'done' },
        { node: 'cnn', label: 'CNN identified: RO Membrane Housing (0.96)', startedAt: 200, endedAt: 300, status: 'done' },
        { node: 'rewrite_query', label: 'Searching knowledge base...', startedAt: 300, endedAt: 800, status: 'done' },
        { node: 'task_generator', label: 'Generating checks...', startedAt: 800, endedAt: 1800, status: 'done' },
      ],
    },
    assistantReply: 'The local classifier matched **RO Membrane Housing** from your photo without calling a VLM. Let’s run two quick deterministic checks first:',
    tasks: [
      { id: 'q1', question: 'Did you flush the new carbon pre-filter for 5 minutes?', expected_user_input_type: 'toggle' },
      { id: 'q2', question: 'Current outlet TDS reading (if available)', expected_user_input_type: 'text' },
    ],
    followUpReply: 'Got it — trapped air or carbon fines after a filter swap usually clear once flushed. Open the feed valve halfway for 3 minutes and recheck flow.',
  },
  {
    id: 'vlm-escalation',
    label: 'VLM Escalation',
    badge: 'Only when needed',
    userPrompt: 'Attached photo (no description)',
    pipeline: {
      startedAt: 0,
      endedAt: 2500,
      isStreaming: false,
      stages: [
        { node: 'gatekeeper', label: 'Evaluating query & domain...', startedAt: 0, endedAt: 200, status: 'done' },
        { node: 'cnn', label: 'CNN confidence low (0.41) — escalating to VLM...', startedAt: 200, endedAt: 400, status: 'done' },
        { node: 'image_analysis', label: 'Inspecting image with VLM...', startedAt: 400, endedAt: 1700, status: 'done' },
        { node: 'clarifier', label: 'Clarifying...', startedAt: 1700, endedAt: 2500, status: 'done' },
      ],
    },
    assistantReply: 'The quick classifier wasn’t confident enough on the angled photo, so it escalated to the **VLM**. I can see moisture near the elbow fitting—confirm two details:',
    tasks: [
      { id: 'q1', question: 'Is water actively dripping while the pump runs?', expected_user_input_type: 'toggle' },
      { id: 'q2', question: 'Which side feels wet (inlet or drain)?', expected_user_input_type: 'text' },
    ],
    followUpReply: 'Thanks. Reseat the push-to-connect tubing until it clicks past the O-ring, then wipe dry and test under pressure.',
  },
];

/**
 * Interactive preview on the landing page using the app's own PipelineProgress
 * and ChecklistCard components to demonstrate a deterministic + escalation flow.
 */
export default function LandingSimulation({ onStartDiagnosis }) {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(1);
  const [submittedSummary, setSubmittedSummary] = useState(null);
  const [submittedAnswers, setSubmittedAnswers] = useState(null);

  const scenario = SCENARIOS[scenarioIndex];

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setVisibleSteps(2), 450),
      window.setTimeout(() => setVisibleSteps(3), 900),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [scenarioIndex]);

  const handleSelectScenario = (index) => {
    setScenarioIndex(index);
    setVisibleSteps(1);
    setSubmittedSummary(null);
    setSubmittedAnswers(null);
  };

  const handleDemoSubmit = (answers) => {
    setSubmittedAnswers(answers);
    setSubmittedSummary(formatChecklistDisplay(scenario.tasks, answers));
  };

  return (
    <aside className="sim-shell" aria-label="Interactive diagnostic preview">
      <div className="sim-topbar">
        <div className="sim-tabs" role="tablist" aria-label="Simulation scenarios">
          {SCENARIOS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={scenarioIndex === index}
              className={`sim-tab${scenarioIndex === index ? ' is-active' : ''}`}
              onClick={() => handleSelectScenario(index)}
            >
              <span>{item.label}</span>
              <span className="sim-tab-badge">{item.badge}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sim-conversation">
        <div className="message-row message-user">
          <div className="message-bubble">
            <p>{scenario.userPrompt}</p>
          </div>
        </div>

        {visibleSteps >= 2 && (
          <div className="message-row">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M14.4 6.1a5 5 0 0 0-6.5 6.5L3.7 16.8a2.1 2.1 0 0 0 3 3l4.2-4.2a5 5 0 0 0 6.5-6.5l-3.1 3.1-3.3-3.3 3.4-2.8Z" />
              </svg>
            </span>
            <div className="assistant-message-stack">
              <PipelineProgress pipeline={scenario.pipeline} now={scenario.pipeline.endedAt} />
              <div className="message-bubble">
                <ReactMarkdown>{scenario.assistantReply}</ReactMarkdown>
              </div>
              {visibleSteps >= 3 && (
                <ChecklistCard
                  tasks={scenario.tasks}
                  isSubmitted={Boolean(submittedSummary)}
                  submittedAnswers={submittedAnswers}
                  onSubmit={handleDemoSubmit}
                />
              )}
            </div>
          </div>
        )}

        {submittedSummary && (
          <>
            <div className="message-row message-user">
              <div className="message-bubble">
                <ReactMarkdown>{submittedSummary}</ReactMarkdown>
              </div>
            </div>
            <div className="message-row">
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M14.4 6.1a5 5 0 0 0-6.5 6.5L3.7 16.8a2.1 2.1 0 0 0 3 3l4.2-4.2a5 5 0 0 0 6.5-6.5l-3.1 3.1-3.3-3.3 3.4-2.8Z" />
                </svg>
              </span>
              <div className="assistant-message-stack">
                <div className="message-bubble">
                  <ReactMarkdown>{scenario.followUpReply}</ReactMarkdown>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="sim-footer">
        <span>Try clicking the checklist above — it&apos;s the live UI.</span>
        <button type="button" className="footer-link" onClick={onStartDiagnosis}>
          Open full troubleshooter →
        </button>
      </div>
    </aside>
  );
}
