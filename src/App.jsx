import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import ChecklistCard from './ChecklistCard.jsx';
import LandingSimulation from './LandingSimulation.jsx';
import PipelineProgress from './PipelineProgress.jsx';
import {
  formatChecklistDisplay,
  formatChecklistSubmission,
  normalizeTasks,
} from './checklist.js';
import diagnosticWiki from './diagnostic-system-wiki.md?raw';
import {
  advancePipelineStage,
  createPipelineState,
  finishPipeline,
} from './pipeline.js';
import { waitForService } from './service.js';
import { readErrorMessage, readSseStream } from './sse.js';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');
const HEALTH_REQUEST_TIMEOUT_MS = 10_000;

async function checkBackendHealth(remainingMs) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    Math.min(HEALTH_REQUEST_TIMEOUT_MS, remainingMs),
  );

  try {
    const response = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
    if (!response.ok) return false;
    const health = await response.json();
    return health.status === 'ok';
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function executeDiagnosticQuery(payload, onUpdate) {
  let pipeline = createPipelineState(performance.now());
  let accumulatedContent = '';
  let accumulatedTasks = [];

  onUpdate({ content: accumulatedContent, tasks: accumulatedTasks, pipeline });

  try {
    const response = await fetch(`${API_BASE_URL}/api/query`, {
      method: 'POST',
      body: payload,
    });

    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }

    if (!response.body) {
      throw new Error('Streaming response body is unavailable.');
    }

    await readSseStream(response.body, (data) => {
      if (data.type === 'status' && typeof data.node === 'string') {
        pipeline = advancePipelineStage(
          pipeline,
          { node: data.node, label: data.label },
          performance.now(),
        );
        onUpdate({ content: accumulatedContent, tasks: accumulatedTasks, pipeline });
      } else if (data.type === 'token' && typeof data.content === 'string') {
        accumulatedContent += data.content;
        onUpdate({ content: accumulatedContent, tasks: accumulatedTasks, pipeline });
      } else if (data.type === 'tasks' && Array.isArray(data.tasks)) {
        const validTasks = normalizeTasks(data.tasks);
        if (validTasks.length > 0) {
          accumulatedTasks = validTasks;
          onUpdate({ content: accumulatedContent, tasks: accumulatedTasks, pipeline });
        }
      } else if (data.type === 'done') {
        pipeline = finishPipeline(pipeline, performance.now());
        onUpdate({ content: accumulatedContent, tasks: accumulatedTasks, pipeline });
      } else if (data.type === 'error') {
        throw new Error(data.content || data.message || 'Unable to process this request.');
      }
    });

    if (pipeline.isStreaming) {
      pipeline = finishPipeline(pipeline, performance.now());
    }

    const finalContent = !accumulatedContent.trim() && accumulatedTasks.length === 0
      ? 'No response was received. Please try again or add a short description of the issue.'
      : accumulatedContent;

    onUpdate({ content: finalContent, tasks: accumulatedTasks, pipeline });
  } catch (error) {
    console.error(error);
    pipeline = finishPipeline(pipeline, performance.now());
    const errorMessage = error instanceof Error && error.message
      ? error.message
      : 'Something went wrong while contacting the diagnostic service.';
    onUpdate({
      content: accumulatedContent.trim()
        ? `${accumulatedContent}\n\n_Error: ${errorMessage}_`
        : `Sorry, I couldn't complete that request: ${errorMessage}`,
      tasks: accumulatedTasks,
      pipeline,
    });
  }
}

function createSessionId() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const DOMAINS = [
  {
    id: 'reverse_osmosis',
    name: 'Water purifiers',
    detail: 'Leaks, low flow, and filter or pump issues',
    icon: 'water',
  },
  {
    id: 'pc_hardware',
    name: 'Computer hardware',
    detail: 'Boot problems, component checks, and error codes',
    icon: 'computer',
  },
  {
    id: 'automotive',
    name: 'Vehicles',
    detail: 'Engine symptoms and under-the-hood checks',
    icon: 'vehicle',
  },
];

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <rect className="brand-mark-frame" x="3" y="3" width="18" height="18" rx="4" />
        <path className="brand-mark-route" d="M7 15h3.5l3-6H17" />
        <circle className="brand-mark-node" cx="7" cy="15" r="1.75" />
        <circle className="brand-mark-accent" cx="17" cy="9" r="2" />
      </svg>
    </span>
  );
}

function DomainIcon({ name }) {
  if (name === 'water') {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3.5S6.5 10 6.5 14.2a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5Z" />
        <path d="M9.5 15.2a2.5 2.5 0 0 0 2.5 2.5" />
      </svg>
    );
  }
  if (name === 'computer') {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="4.5" width="17" height="12" rx="1.5" />
        <path d="M8 20h8M12 16.5V20" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 11 1.6-4.1A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.4L19 11" />
      <path d="M4 11h16l1 2v5H3v-5l1-2ZM6 18v1.5M18 18v1.5M6.5 14.5h.01M17.5 14.5h.01" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.8-8.8a3.7 3.7 0 0 1 5.2 5.2l-8.8 8.8a1.8 1.8 0 0 1-2.6-2.6l8.2-8.2" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m21 3-7.2 18-3.6-7.2L3 10.2 21 3Z" />
      <path d="M10.2 13.8 15 9" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19 12H5m6 6-6-6 6-6" />
    </svg>
  );
}

function NewSessionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ThemeIcon({ isDark }) {
  return isDark ? (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z" />
    </svg>
  );
}

export default function App() {
  const [hasEntered, setHasEntered] = useState(false);
  const [showWiki, setShowWiki] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [theme, setTheme] = useState(() => (
    window.localStorage.getItem('fieldnote-theme') === 'dark' ? 'dark' : 'light'
  ));
  const [sessionId, setSessionId] = useState(createSessionId);
  const [activeDomain, setActiveDomain] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pipelineNow, setPipelineNow] = useState(0);
  const [serviceStatus, setServiceStatus] = useState('checking');
  const [wakeStatus, setWakeStatus] = useState('idle');
  const imagePreviewUrls = useRef(new Set());
  const composerInput = useRef(null);
  const wakeInProgress = useRef(false);
  const pendingQuery = useRef(null);

  useEffect(() => {
    window.localStorage.setItem('fieldnote-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!isUploading) return undefined;

    const tick = () => setPipelineNow(performance.now());
    const initialId = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, 100);

    return () => {
      window.clearTimeout(initialId);
      window.clearInterval(intervalId);
    };
  }, [isUploading]);

  useEffect(() => {
    const input = composerInput.current;
    if (!input) return;

    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
  }, [inputText]);

  useEffect(() => {
    let isActive = true;
    const controller = new AbortController();

    const checkServiceHealth = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
        const health = await response.json();
        if (isActive && !wakeInProgress.current) {
          setServiceStatus(response.ok && health.status === 'ok' ? 'available' : 'degraded');
        }
      } catch {
        if (isActive && !wakeInProgress.current) setServiceStatus('unavailable');
      }
    };

    checkServiceHealth();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  useEffect(() => () => {
    imagePreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const activeDomainInfo = DOMAINS.find((domain) => domain.id === activeDomain);
  const isChatView = activeDomain !== null;

  const handleSelectDomain = (domainId) => {
    const domain = DOMAINS.find((item) => item.id === domainId);
    setActiveDomain(domainId);
    setMessages([
      {
        role: 'assistant',
        content: `Let's take a closer look at your **${domain.name.toLowerCase()}**. Describe what you noticed, or attach a clear photo to help explain the issue.`,
      },
    ]);
  };

  const sendQuery = async (request) => {
    if (wakeInProgress.current) return false;

    const { query, displayContent, attachment, onConnected } = request;
    wakeInProgress.current = true;
    pendingQuery.current = request;
    setIsUploading(true);
    setWakeStatus('waking');
    setServiceStatus('waking');

    try {
      const isReady = await waitForService(checkBackendHealth);
      if (!isReady) {
        setWakeStatus('timeout');
        setServiceStatus('unavailable');
        return false;
      }

      pendingQuery.current = null;
      setWakeStatus('idle');
      setServiceStatus('available');
      onConnected?.();

      setMessages((previous) => [
        ...previous,
        {
          role: 'user',
          content: displayContent ?? query,
          imageUrl: attachment?.previewUrl,
          imageName: attachment?.file.name,
        },
        {
          role: 'assistant',
          content: '',
          tasks: [],
          checklistSubmitted: false,
          pipeline: createPipelineState(),
        },
      ]);

      const payload = new FormData();
      payload.append('query', query);
      payload.append('domain', activeDomain);
      payload.append('uuid', sessionId);
      if (attachment) {
        payload.append('image', attachment.file);
      }

      const updateActiveAssistantMessage = ({ content, tasks, pipeline }) => {
        setMessages((previous) => {
          const updated = [...previous];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content,
            tasks,
            pipeline,
          };
          return updated;
        });
      };

      await executeDiagnosticQuery(payload, updateActiveAssistantMessage);
      return true;
    } finally {
      wakeInProgress.current = false;
      setIsUploading(false);
    }
  };

  const handleRetryWake = () => {
    if (pendingQuery.current) {
      void sendQuery(pendingQuery.current);
    }
  };

  const handleEditWakeQuery = () => {
    pendingQuery.current = null;
    setWakeStatus('idle');
  };

  const handleSend = async () => {
    const currentInput = inputText.trim();
    if ((!currentInput && !selectedFile) || isUploading) return;

    const attachment = selectedFile;
    await sendQuery({
      query: currentInput,
      displayContent: currentInput,
      attachment,
      onConnected: () => {
        setInputText('');
        setSelectedFile(null);
      },
    });
  };

  const handleChecklistSubmit = async (messageIndex, tasks, answers) => {
    if (isUploading) return;

    const query = formatChecklistSubmission(tasks, answers);
    const displayContent = formatChecklistDisplay(tasks, answers);
    if (!query) return;

    const attachment = selectedFile;
    await sendQuery({
      query,
      displayContent,
      attachment,
      onConnected: () => {
        setSelectedFile(null);
        setMessages((previous) => previous.map((message, index) => (
          index === messageIndex
            ? { ...message, checklistSubmitted: true, submittedAnswers: { ...answers } }
            : message
        )));
      },
    });
  };

  const handleBack = () => {
    if (isChatView) {
      setActiveDomain(null);
      setSelectedFile(null);
      setMessages([]);
      setInputText('');
      return;
    }
    setHasEntered(false);
  };

  const handleNewSession = () => {
    setSessionId(createSessionId());
    setHasEntered(false);
    setShowWiki(false);
    setShowAbout(false);
    setActiveDomain(null);
    setMessages([]);
    setInputText('');
    setSelectedFile(null);
    imagePreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    imagePreviewUrls.current.clear();
  };

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="app-header">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            setShowWiki(false);
            setShowAbout(false);
            setHasEntered(false);
            setActiveDomain(null);
            setMessages([]);
            setSelectedFile(null);
          }}
          aria-label="Diagnostic home"
        >
          <BrandMark />
          <span>Fieldnote</span>
        </a>
        <div className="header-right">
          <span className="header-caption">Guided troubleshooting</span>
          <span
            className={`service-status service-status-${serviceStatus}`}
            role="status"
            aria-live="polite"
          >
            <span className="service-status-dot" />
            {serviceStatus === 'checking' && 'Checking service'}
            {serviceStatus === 'available' && 'Service available'}
            {serviceStatus === 'degraded' && 'Service degraded'}
            {serviceStatus === 'unavailable' && 'Service unavailable'}
            {serviceStatus === 'waking' && 'Waking service'}
          </span>
          <button
            className="text-button theme-toggle"
            type="button"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-pressed={theme === 'dark'}
          >
            <ThemeIcon isDark={theme === 'dark'} />
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button
            className="text-button new-session-button"
            type="button"
            onClick={handleNewSession}
            disabled={isUploading}
            aria-label="Start a new diagnostic session"
            title={isUploading ? 'Wait for the current response to finish' : 'Start a new diagnostic session'}
          >
            <NewSessionIcon />
            <span>New session</span>
          </button>
          {!showWiki && !showAbout && (
            <button
              className="text-button how-it-works-button"
              type="button"
              onClick={() => setShowWiki(true)}
            >
              <span>How it works</span>
            </button>
          )}
          {!showWiki && !showAbout && (
            <button
              className="text-button team-page-button"
              type="button"
              onClick={() => setShowAbout(true)}
            >
              <span>For teams</span>
            </button>
          )}
          {(showWiki || showAbout || hasEntered || isChatView) && (
            <button
              className="text-button"
              type="button"
              onClick={showWiki || showAbout
                ? () => {
                    setShowWiki(false);
                    setShowAbout(false);
                  }
                : handleBack}
              aria-label={isChatView && !showWiki && !showAbout ? 'All systems' : undefined}
            >
              <BackIcon />
              <span>{showWiki || showAbout ? 'Back to app' : isChatView ? 'All systems' : 'Home'}</span>
            </button>
          )}
        </div>
      </header>

      <main className={`page-main${showWiki ? ' page-main-wiki' : ''}${showAbout ? ' page-main-about' : ''}`}>
        {showWiki ? (
          <article className="wiki-page">
            <p className="eyebrow"><span className="eyebrow-dot" /> Fieldnote guide</p>
            <div className="wiki-content">
              <ReactMarkdown>{diagnosticWiki}</ReactMarkdown>
            </div>
          </article>
        ) : showAbout ? (
          <article className="about-page">
            <section className="about-hero" aria-labelledby="about-title">
              <p className="eyebrow"><span className="eyebrow-dot" /> Build your own way</p>
              <h1 id="about-title">Deterministic at the core. Flexible in how you connect.</h1>
              <p className="about-lede">
                The middle ground is where reliability lives. Pair fast deterministic tools with
                selective model judgment—and soon, plug them into your own stack via our MCP server and API.
              </p>
              <div className="knowledge-flow" aria-label="Modular diagnostic pipeline">
                <span>CNN pre-check</span>
                <ArrowIcon />
                <span>Automated KB</span>
                <ArrowIcon />
                <span>VLM if needed</span>
                <ArrowIcon />
                <span>MCP &amp; API</span>
              </div>
            </section>

            <section className="about-principles about-principles-4" aria-label="Platform capabilities">
              <div className="about-principle">
                <span className="principle-number">01 · VISION COST</span>
                <h2>Add a CNN in front</h2>
                <p>
                  Drop in a lightweight classifier for initial component identification.
                  Resolve obvious parts locally and cut VLM token costs before escalation.
                </p>
              </div>
              <div className="about-principle">
                <span className="principle-number">02 · KNOWLEDGE BASE</span>
                <h2>Automated ingestion</h2>
                <p>
                  Feed in manuals, schematics, and service guides to build a dedicated,
                  domain-scoped troubleshooter for your customers—without manual prompt tuning.
                </p>
              </div>
              <div className="about-principle">
                <span className="principle-number">03 · ESCALATION</span>
                <h2>VLM only when needed</h2>
                <p>
                  When a photo is ambiguous or confidence is low, escalate cleanly to a VLM.
                  Every step stays visible in the live pipeline timeline.
                </p>
              </div>
              <div className="about-principle">
                <span className="principle-number">04 · COMING SOON</span>
                <h2>MCP &amp; API access</h2>
                <p>
                  Interact your own way: expose diagnostic tools over MCP to your own agents,
                  or stream <code className="inline-code">status</code>, <code className="inline-code">token</code>,
                  and <code className="inline-code">tasks</code> events via REST/SSE API.
                </p>
              </div>
            </section>

            <aside className="approach-note">
              <p className="approach-quote">“Build deterministic tools where repeatability matters. Use models where judgment helps.”</p>
              <p>
                MCP tool endpoints and public REST/SSE API keys are coming soon.
                Until then, you can test the full deterministic + VLM escalation workflow
                live in the troubleshooter.
              </p>
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setShowAbout(false);
                  setHasEntered(true);
                }}
              >
                Try the troubleshooter
                <ArrowIcon />
              </button>
            </aside>
          </article>
        ) : !hasEntered ? (
          <div className="landing-stack">
            <section className="intro-layout" aria-labelledby="intro-title">
              <div className="intro-copy">
                <p className="eyebrow"><span className="eyebrow-dot" /> Deterministic tools · Guided judgment</p>
                <h1 id="intro-title">Not another LLM wrapper. Built to be deterministic.</h1>
                <p className="intro-description">
                  We could be lazy and hand you an agent with a system prompt. Instead, we build
                  maintainable, deterministic tools—from fast CNN component checks and automated
                  knowledge bases to VLM escalation only when needed.
                </p>
                <div className="intro-actions">
                  <button
                    className="primary-button intro-button"
                    type="button"
                    onClick={() => setHasEntered(true)}
                  >
                    Start a diagnosis
                    <ArrowIcon />
                  </button>
                  <button
                    className="secondary-button intro-button"
                    type="button"
                    onClick={() => setShowAbout(true)}
                  >
                    <span>Build your own (MCP &amp; API)</span>
                  </button>
                </div>
                <p className="intro-note">
                  Use our UI or bring your own tools—MCP server and API coming soon.
                </p>
              </div>

              <LandingSimulation onStartDiagnosis={() => setHasEntered(true)} />
            </section>

            <section className="landing-steps" aria-label="How the pipeline works">
              <div className="landing-step">
                <span className="principle-number">01</span>
                <h2>CNN first, tokens saved</h2>
                <p>A lightweight classifier identifies common components locally before any expensive vision model runs.</p>
              </div>
              <div className="landing-step">
                <span className="principle-number">02</span>
                <h2>Automated knowledge base</h2>
                <p>Manuals and service guides are indexed into scoped retrieval—giving your customers a dedicated troubleshooter.</p>
              </div>
              <div className="landing-step">
                <span className="principle-number">03</span>
                <h2>Structured checklists</h2>
                <p>Clear Yes/No and reading checks keep troubleshooting deterministic, inspectable, and easy to follow.</p>
              </div>
              <div className="landing-step">
                <span className="principle-number">04</span>
                <h2>VLM escalation if needed</h2>
                <p>Only when confidence is low or the symptom is unclear does the pipeline escalate to vision-language reasoning.</p>
              </div>
            </section>
          </div>
        ) : !isChatView ? (
          <section className="systems-section" aria-labelledby="systems-title">
            <div className="section-heading">
              <p className="eyebrow">Choose a system</p>
              <h1 id="systems-title">What needs a closer look?</h1>
              <p>Select the area that best matches the problem.</p>
            </div>
            <div className="domain-grid">
              {DOMAINS.map((domain) => (
                <button
                  className="domain-card"
                  key={domain.id}
                  type="button"
                  onClick={() => handleSelectDomain(domain.id)}
                >
                  <span className="domain-icon"><DomainIcon name={domain.icon} /></span>
                  <span className="domain-card-copy">
                    <strong>{domain.name}</strong>
                    <span>{domain.detail}</span>
                  </span>
                  <span className="card-arrow"><ArrowIcon /></span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="chat-section" aria-label={`${activeDomainInfo.name} diagnosis`}>
            <div className="chat-heading">
              <div className="chat-title">
                <span className="domain-icon"><DomainIcon name={activeDomainInfo.icon} /></span>
                <div>
                  <p className="eyebrow">Diagnosis</p>
                  <h1>{activeDomainInfo.name}</h1>
                </div>
              </div>
              <span className="conversation-label">Conversation</span>
            </div>

            <div className="conversation" aria-live="polite">
              {messages.map((message, index) => (
                <div className={`message-row ${message.role === 'user' ? 'message-user' : ''}`} key={index}>
                  {message.role !== 'user' && <BrandMark />}
                  {message.role === 'user' ? (
                    <div className="message-bubble">
                      {message.content && <ReactMarkdown>{message.content}</ReactMarkdown>}
                      {message.imageUrl && (
                        <img
                          className="message-image"
                          src={message.imageUrl}
                          alt={`Attached image: ${message.imageName}`}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="assistant-message-stack">
                      {message.pipeline && (
                        <PipelineProgress pipeline={message.pipeline} now={pipelineNow} />
                      )}
                      {(message.content || message.imageUrl) && (
                        <div className="message-bubble">
                          {message.content && <ReactMarkdown>{message.content}</ReactMarkdown>}
                          {message.imageUrl && (
                            <img
                              className="message-image"
                              src={message.imageUrl}
                              alt={`Attached image: ${message.imageName}`}
                            />
                          )}
                        </div>
                      )}
                      {Array.isArray(message.tasks) && message.tasks.length > 0 && (
                        <ChecklistCard
                          tasks={message.tasks}
                          isSubmitted={Boolean(message.checklistSubmitted)}
                          submittedAnswers={message.submittedAnswers}
                          isUploading={isUploading || wakeStatus === 'timeout'}
                          onSubmit={(answers) => handleChecklistSubmit(index, message.tasks, answers)}
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
              {isUploading
                && wakeStatus === 'idle'
                && !messages.some((message) => message.pipeline?.isStreaming) && (
                <div className="message-row">
                  <BrandMark />
                  <div className="message-bubble loading-message">
                    <span className="loading-dots" aria-hidden="true"><i /><i /><i /></span>
                    Checking the details…
                  </div>
                </div>
              )}
            </div>

            {wakeStatus !== 'idle' && (
              <div
                className={`service-wake-card${wakeStatus === 'timeout' ? ' service-wake-card-timeout' : ''}`}
                role={wakeStatus === 'timeout' ? 'alert' : 'status'}
                aria-live={wakeStatus === 'timeout' ? 'assertive' : 'polite'}
              >
                <span className="service-wake-icon" aria-hidden="true">
                  {wakeStatus === 'waking' ? <span /> : '!'}
                </span>
                <div className="service-wake-copy">
                  <strong>
                    {wakeStatus === 'waking'
                      ? 'Waking up the diagnostic service…'
                      : 'The service is taking longer than expected.'}
                  </strong>
                  <span>
                    {wakeStatus === 'waking'
                      ? 'The backend may be starting from sleep. We’ll send your question when it’s ready.'
                      : 'Your question and attachment are still here. Try again, or edit your question.'}
                  </span>
                </div>
                {wakeStatus === 'timeout' && (
                  <div className="service-wake-actions">
                    <button type="button" className="service-wake-retry" onClick={handleRetryWake}>
                      Try again
                    </button>
                    <button type="button" className="service-wake-edit" onClick={handleEditWakeQuery}>
                      Edit question
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="composer-wrap">
              {selectedFile && (
                <div className="file-chip">
                  <img src={selectedFile.previewUrl} alt="" aria-hidden="true" />
                  <span>{selectedFile.file.name}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    disabled={isUploading || wakeStatus === 'timeout'}
                    aria-label="Remove attached image"
                  >
                    ×
                  </button>
                </div>
              )}
              <div className="composer">
                <label className="icon-button attach-button" aria-label="Attach an image">
                  <PaperclipIcon />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (!file) return;

                      const previewUrl = URL.createObjectURL(file);
                      imagePreviewUrls.current.add(previewUrl);
                      setSelectedFile({ file, previewUrl });
                    }}
                    disabled={isUploading || wakeStatus === 'timeout'}
                  />
                </label>
                <textarea
                  ref={composerInput}
                  rows={1}
                  placeholder="Describe what you noticed…"
                  value={inputText}
                  onChange={(event) => setInputText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                  disabled={isUploading || wakeStatus === 'timeout'}
                  aria-label="Describe the issue"
                />
                <button
                  className="send-button"
                  type="button"
                  onClick={handleSend}
                  disabled={isUploading || wakeStatus === 'timeout' || (!inputText.trim() && !selectedFile)}
                  aria-label="Send message"
                >
                  <SendIcon />
                </button>
              </div>
              <p className="composer-note">Avoid sharing personal or sensitive information.</p>
            </div>
          </section>
        )}
      </main>
      <footer className="app-footer">
        <span>Fieldnote</span>
        <span>Practical guidance, one step at a time.</span>
        <button
          className="footer-link"
          type="button"
          onClick={() => {
            setShowWiki(false);
            setShowAbout(true);
          }}
        >
          For teams
        </button>
        <div className="ember-easter-egg">
          <button
            className="ember-trigger"
            type="button"
            aria-label="Reveal the hidden ember"
            aria-expanded={showEasterEgg}
            aria-controls="ember-note"
            onClick={() => setShowEasterEgg((visible) => !visible)}
          >
            <svg className="ember-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path
                className="ember-outer"
                d="M13.2 2.8c1.1 4.1-2.2 5.5-3.2 7.3-.5-1.5-.4-2.7.1-4.1C7.2 8.5 5 11.4 5 14.7a7 7 0 0 0 14 0c0-4.5-2.3-7.5-5.8-11.9Z"
              />
              <path
                className="ember-core"
                d="M12.4 12.1c.4 1.6-1.1 2.3-1.3 3.4-.7-.5-.8-1.1-.6-1.8-1.3 1.1-1.8 2.2-1.8 3.2a3.3 3.3 0 0 0 6.6 0c0-1.8-.9-3.1-2.9-4.8Z"
              />
            </svg>
          </button>
          {showEasterEgg && (
            <span className="ember-note" id="ember-note" role="status">
              A solitary white flame dwindles in the dark.
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
