import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';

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
        <path d="M14.4 6.1a5 5 0 0 0-6.5 6.5L3.7 16.8a2.1 2.1 0 0 0 3 3l4.2-4.2a5 5 0 0 0 6.5-6.5l-3.1 3.1-3.3-3.3 3.4-2.8Z" />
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

export default function App() {
  const [hasEntered, setHasEntered] = useState(false);
  const [activeDomain, setActiveDomain] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const imagePreviewUrls = useRef(new Set());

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

  const handleSend = async () => {
    const currentInput = inputText.trim();
    if ((!currentInput && !selectedFile) || isUploading) return;

    const attachment = selectedFile;
    setMessages((previous) => [
      ...previous,
      {
        role: 'user',
        content: currentInput,
        imageUrl: attachment?.previewUrl,
        imageName: attachment?.file.name,
      },
    ]);
    setInputText('');
    setSelectedFile(null);
    setIsUploading(true);

    const payload = new FormData();
    payload.append('query', currentInput);
    payload.append('domain', activeDomain);
    payload.append('uuid', 'user-session-001');
    if (attachment) {
      payload.append('image', attachment.file);
    }

    try {
      const response = await fetch('http://127.0.0.1:8000/api/query', {
        method: 'POST',
        body: payload,
      });
      setMessages((previous) => [...previous, { role: 'assistant', content: '' }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.replace('data: ', ''));
            if (data.type === 'token') {
              accumulatedContent += data.content;
              setMessages((previous) => {
                const updated = [...previous];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  content: accumulatedContent,
                };
                return updated;
              });
            }
          }
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsUploading(false);
    }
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

  return (
    <div className="app-shell">
      <header className="app-header">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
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
          {(hasEntered || isChatView) && (
            <button className="text-button" type="button" onClick={handleBack}>
              <BackIcon />
              <span>{isChatView ? 'All systems' : 'Home'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="page-main">
        {!hasEntered ? (
          <section className="intro-layout" aria-labelledby="intro-title">
            <div className="intro-copy">
              <p className="eyebrow"><span className="eyebrow-dot" /> A practical place to start</p>
              <h1 id="intro-title">Understand the issue. Find your next step.</h1>
              <p className="intro-description">
                Work through common problems with clear, guided checks for water
                purifiers, computers, and vehicles.
              </p>
              <button
                className="primary-button intro-button"
                type="button"
                onClick={() => setHasEntered(true)}
              >
                Start a diagnosis
                <ArrowIcon />
              </button>
              <p className="intro-note">No setup needed. Choose a system to begin.</p>
            </div>

            <aside className="workflow-card" aria-label="How it works">
              <div className="workflow-heading">
                <span className="workflow-icon"><BrandMark /></span>
                <div>
                  <p className="workflow-overline">A simple process</p>
                  <h2>Start with what you know</h2>
                </div>
              </div>
              <ol className="workflow-steps">
                <li>
                  <span className="step-number">1</span>
                  <div><strong>Choose a system</strong><span>Pick the equipment you need help with.</span></div>
                </li>
                <li>
                  <span className="step-number">2</span>
                  <div><strong>Describe the symptoms</strong><span>Add a photo if it helps show the problem.</span></div>
                </li>
                <li>
                  <span className="step-number">3</span>
                  <div><strong>Review practical checks</strong><span>Work through the next steps at your pace.</span></div>
                </li>
              </ol>
              <div className="workflow-footnote">
                <span className="info-icon" aria-hidden="true">i</span>
                <span>For safety-critical problems, contact a qualified professional.</span>
              </div>
            </aside>
          </section>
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
                </div>
              ))}
              {isUploading && (
                <div className="message-row">
                  <BrandMark />
                  <div className="message-bubble loading-message">
                    <span className="loading-dots" aria-hidden="true"><i /><i /><i /></span>
                    Checking the details…
                  </div>
                </div>
              )}
            </div>

            <div className="composer-wrap">
              {selectedFile && (
                <div className="file-chip">
                  <img src={selectedFile.previewUrl} alt="" aria-hidden="true" />
                  <span>{selectedFile.file.name}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    disabled={isUploading}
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
                    disabled={isUploading}
                  />
                </label>
                <input
                  type="text"
                  placeholder="Describe what you noticed…"
                  value={inputText}
                  onChange={(event) => setInputText(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && handleSend()}
                  disabled={isUploading}
                  aria-label="Describe the issue"
                />
                <button
                  className="send-button"
                  type="button"
                  onClick={handleSend}
                  disabled={isUploading || (!inputText.trim() && !selectedFile)}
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
      </footer>
    </div>
  );
}
