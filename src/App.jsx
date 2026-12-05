import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';

const DOMAINS = [
  { id: 'reverse_osmosis', name: 'Water Purifier Triage', icon: '🚰', desc: 'Identify leaks, flow errors, and component status.' },
  { id: 'pc_hardware', name: 'PC Builder Helpdesk', icon: '🖥️', desc: 'Troubleshoot boot failures, post errors, and hardware conflicts.' },
  { id: 'automotive', name: 'Engine Bay Triage', icon: '🚘', desc: 'Map system symptoms to component-specific manual steps.' }
];

const AttachIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>;
const SendIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4Z"/></svg>;
const ChangeIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/></svg>;

export default function App() {
  const [activeDomain, setActiveDomain] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const isChatView = activeDomain !== null;

  const handleSelectDomain = (domainId) => {
    setActiveDomain(domainId);
    setMessages([
      { role: 'assistant', content: `The diagnostic environment for **${domainId.replace('_', ' ').toUpperCase()}** is now active. Please upload a clear photo of the hardware area or describe the exact symptom below.` }
    ]);
  };

 const handleSend = async () => {
    const currentInput = inputText;
  setMessages(prev => [...prev, { role: 'user', content: currentInput }]);
  setInputText("");
  setIsUploading(true);

  const payload = new FormData();
  payload.append("query", currentInput);
  payload.append("domain", activeDomain);
  payload.append("uuid", "user-session-001");
  if (selectedFile) {
    payload.append("image", selectedFile); // The binary file
  }
  if (!inputText.trim() && !selectedFile) return;
    try {
          const response = await fetch("http://127.0.0.1:8000/api/query", {
      method: "POST",
      body: payload, // No "Content-Type" header; browser sets this automatically with boundary
        });
      setMessages(prev => [...prev, {content: "" }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = ""; // Local variable for the current message stream

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = JSON.parse(line.replace("data: ", ""));
            if (data.type === 'token') {
              accumulatedContent += data.content;
              
              // ATOMIC UPDATE: Directly update the last message in state
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { 
                  ...updated[updated.length - 1], 
                  content: accumulatedContent 
                };
                return updated;
              });
            }
          }
        }
      }
    } catch (e) { console.error(e); } finally { setIsUploading(false); }
  };

  return (
    // Background updated to a clean, soft Cool Gray (bg-slate-50)
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased flex flex-col font-sans">
      
      {/* 1. Header (Premium Deep Navy Brand Contrast) */}
      <header className="sticky top-0 z-10 border-b border-slate-900 bg-slate-950 px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-xl">🔧</span>
          <h1 className="text-lg font-bold text-white tracking-tight">
            Diagnostic <span className="text-blue-400 font-medium">Orchestrator</span>
          </h1>
        </div>
        {isChatView && (
          <button 
            onClick={() => { setActiveDomain(null); setSelectedFile(null); setMessages([]); }} 
            className="text-[13px] text-slate-300 hover:text-white flex items-center gap-1.5 transition px-3 py-1.5 rounded-xl hover:bg-slate-800 border border-slate-800"
          >
            <ChangeIcon /> Change Domain
          </button>
        )}
      </header>

      {/* 2. Main Area Grid Canvas */}
      <main className="flex-1 flex flex-col w-full max-w-7xl mx-auto p-6 md:p-8 justify-center items-center">
        
        {!isChatView ? (
          /* =============================================================== */
          /* VIEW A: Landing Screen (Navy Headlines + Shadow White Cards)   */
          /* =============================================================== */
          <div className="w-full flex-1 flex flex-col items-center justify-center space-y-10 max-w-5xl mx-auto py-8">
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl text-slate-900">
                Hey, what are we diagnosing today?
              </h2>
              <p className="text-base text-slate-600 max-w-lg mx-auto">
                Select your specialized environment track below to activate custom vision checkpoints.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
              {DOMAINS.map((domain) => (
                <button 
                  key={domain.id}
                  onClick={() => handleSelectDomain(domain.id)}
                  // Crisp white cards floating on the cool gray canvas with subtle deep blue highlights
                  className="bg-white border border-slate-200/60 p-6 rounded-2xl text-left transition-all duration-300 shadow-sm hover:shadow-xl hover:border-blue-400 group flex flex-col justify-between min-h-[220px]"
                >
                  <div>
                    <span className="text-4xl block mb-4 transition-transform duration-300 group-hover:scale-105">{domain.icon}</span>
                    <h3 className="text-lg font-bold text-slate-900 mb-2 tracking-tight">
                      {domain.name}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {domain.desc}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-blue-600 mt-4 group-hover:text-blue-700 inline-flex items-center gap-1">
                    Initialize System Track →
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* =============================================================== */
          /* VIEW B: Structured Chat Container                             */
          /* =============================================================== */
          <div className="w-full max-w-3xl flex-1 mx-auto bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden h-[70vh] shadow-lg">
            
            {/* Active Pipeline Header Bar */}
            <div className="bg-slate-950 border-b border-slate-900 px-5 py-3 flex items-center justify-between text-xs text-slate-400 font-medium">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
                <span>Target Node: <strong className="text-slate-200 tracking-wider">{activeDomain.toUpperCase()}</strong></span>
              </div>
              {selectedFile && <span className="text-blue-400 font-medium">📷 Image Bound</span>}
            </div>

            {/* Chat Conversation Stream */}
            <div className="flex-1 p-6 overflow-y-auto space-y-6 bg-slate-50/50">
              {messages.map((msg, index) => (
                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`rounded-2xl px-5 py-3 text-[14px] leading-relaxed max-w-[85%] shadow-sm border ${
                              msg.role === 'user' 
                              ? 'bg-blue-50 border-blue-100 text-blue-950 rounded-br-none' 
                              : 'bg-white border-slate-200 text-slate-900 rounded-bl-none'}`}>
                            <ReactMarkdown>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                </div>
              ))}
              {isUploading && (
                <div className="flex justify-start">
                  <div className="bg-white text-slate-500 rounded-2xl rounded-bl-none px-5 py-3 text-[13px] border border-slate-200 flex items-center gap-2 shadow-sm">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulseDelay1"/>
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulseDelay2"/>
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulseDelay3"/>
                    Thinking...
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Input Bar */}
            <div className="p-4 border-t border-slate-200 bg-white">
              <div className="bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2 px-3 py-2 focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-blue-400 transition-all">
                
                <label className="cursor-pointer text-slate-500 hover:text-blue-600 p-2 rounded-lg transition-all flex items-center justify-center hover:bg-slate-200/50 active:scale-95">
                  <AttachIcon />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={(e) => setSelectedFile(e.target.files[0])} 
                    disabled={isUploading}
                  />
                </label>

                <input 
                  type="text" 
                  placeholder={`Report a specific issue with ${activeDomain.replace('_', ' ')}...`}
                  className="flex-1 bg-transparent px-1 py-1 text-[14px] focus:outline-none text-slate-900 placeholder:text-slate-400"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !isUploading && handleSend()}
                  disabled={isUploading}
                />
                
                <button 
                  onClick={handleSend}
                  disabled={isUploading || (!inputText.trim() && !selectedFile)}
                  className="bg-slate-950 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white p-2 rounded-xl transition-all flex items-center justify-center"
                >
                  <SendIcon />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <style>{`
        @keyframes pulseDelay { 0%, 80%, 100% { opacity: 0; transform: scale(0.8); } 40% { opacity: 1; transform: scale(1); } }
        .animate-pulseDelay1 { animation: pulseDelay 1.4s infinite ease-in-out -0.32s; }
        .animate-pulseDelay2 { animation: pulseDelay 1.4s infinite ease-in-out -0.16s; }
        .animate-pulseDelay3 { animation: pulseDelay 1.4s infinite ease-in-out; }
      `}</style>
    </div>
  );
}