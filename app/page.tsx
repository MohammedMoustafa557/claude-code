'use client';

import { useChat } from '@ai-sdk/react';
import { useEffect, useState, useRef } from 'react';
import { Send, Loader2, Play, TerminalSquare, Check, Paperclip, ChevronDown, ChevronRight, MessageSquare, Plus, Trash } from 'lucide-react';

export default function ChatPage() {
  const [workspaceTree, setWorkspaceTree] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-Context Injector: Fetch the workspace tree on mount
  useEffect(() => {
    async function fetchWorkspace() {
      try {
        const res = await fetch('/api/workspace');
        if (res.ok) {
          const data = await res.json();
          setWorkspaceTree(data.tree);
        }
      } catch (err) {
        console.error('Failed to fetch workspace tree', err);
      }
    }
    fetchWorkspace();
  }, []);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    append,
    setMessages
  } = useChat({
    api: '/api/chat',
    initialInput: "", // Ensure input is never undefined
  });

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  // Custom submit handler to inject invisible context on the FIRST message
  const onFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input || !input.trim()) return;

    if (messages.length === 0 && workspaceTree) {
      // Invisible Context Injection
      const superpoweredInput = `
<system-reminder>
Current Project Workspace Structure:
\`\`\`
${workspaceTree}
\`\`\`
Use this context to inform your answers. Do not mention this tree unless relevant.
</system-reminder>

${input}
      `.trim();

      append({
        role: 'user',
        content: superpoweredInput,
      });

      // Manually clear the input
      handleInputChange({ target: { value: '' } } as any);

      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } else {
      // Normal flow
      handleSubmit(e);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-zinc-800 overflow-hidden">

      {/* Sidebar (Chat History) */}
      <aside className="w-64 border-r border-zinc-900 flex flex-col bg-zinc-950/50 hidden md:flex">
        <div className="p-4 border-b border-zinc-900">
          <button
            onClick={clearChat}
            className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white transition-colors"
          >
            <span>New Chat</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1 text-sm">
          <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider px-2 py-2 mb-1">Recent Chats</div>
          <button className="flex items-center gap-2 w-full px-2 py-2 rounded-lg bg-zinc-900 text-zinc-300 hover:text-zinc-100 text-left truncate transition-colors">
            <MessageSquare className="w-4 h-4 shrink-0 text-zinc-500" />
            <span className="truncate">Current Session</span>
          </button>
          {/* History placeholders could go here */}
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-zinc-950 relative">

        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 border-b border-zinc-900/50 bg-zinc-950/80 backdrop-blur-sm z-10 sticky top-0">
          <div className="flex items-center gap-2 md:hidden">
            <TerminalSquare className="w-5 h-5 text-zinc-400" />
            <h1 className="text-sm font-medium tracking-tight">AI Developer</h1>
          </div>
          <div className="hidden md:flex items-center gap-2">
            <h1 className="text-sm font-medium tracking-tight text-zinc-200">Claude-Style Architecture</h1>
          </div>

          <div className="flex items-center gap-3">
             {workspaceTree && (
              <div className="text-xs text-zinc-500 font-mono flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-900/50 border border-zinc-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Workspace Connected
              </div>
            )}
            <button onClick={clearChat} className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-900 rounded-md transition-colors md:hidden">
              <Trash className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
          <div className="max-w-[800px] mx-auto space-y-8 pb-32">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-5 animate-in fade-in duration-700">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-zinc-800 to-zinc-900 flex items-center justify-center shadow-xl border border-zinc-800">
                  <TerminalSquare className="w-8 h-8 text-zinc-300" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-medium text-zinc-100 tracking-tight">How can I help you build?</h2>
                  <p className="text-sm text-zinc-500 max-w-md leading-relaxed mx-auto">
                    I have full access to your workspace. Ask me to architect solutions, create files, or refactor your codebase.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((message) => {
                // Hide the invisible system-reminder from the UI if it exists in the first user message
                const displayContent = message.role === 'user' && message.content.includes('<system-reminder>')
                  ? message.content.split('</system-reminder>')[1]?.trim() || message.content
                  : message.content;

                return (
                  <div key={message.id} className="flex flex-col group">
                    <div className="flex items-start gap-4">
                      {/* Avatar */}
                      <div className="shrink-0 mt-1">
                        {message.role === 'assistant' ? (
                          <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-sm">
                            <TerminalSquare className="w-4 h-4 text-zinc-400" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center shadow-sm">
                            <div className="w-4 h-4 rounded-full bg-zinc-950"></div>
                          </div>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="font-medium text-sm text-zinc-400 mt-1">
                          {message.role === 'assistant' ? 'Assistant' : 'You'}
                        </div>

                        <div className="text-zinc-300 leading-relaxed">
                          {message.role === 'assistant' ? (
                            <MessageContent content={displayContent} reasoning={message.reasoning} />
                          ) : (
                            <div className="whitespace-pre-wrap text-[15px] text-zinc-100">{displayContent}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Thinking State UI */}
            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex items-start gap-4 animate-in fade-in duration-300">
                <div className="shrink-0 mt-1">
                   <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-sm relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-zinc-700/20 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }}></div>
                      <TerminalSquare className="w-4 h-4 text-zinc-500" />
                   </div>
                </div>
                <div className="flex-1 min-w-0 mt-1.5">
                   <div className="flex items-center gap-2 text-zinc-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm font-medium tracking-tight">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} className="h-4" />
          </div>
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-zinc-950 via-zinc-950 to-transparent pt-10">
          <div className="max-w-[800px] mx-auto relative group">
            <form onSubmit={onFormSubmit} className="relative flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl overflow-hidden focus-within:ring-1 focus-within:ring-zinc-700 focus-within:border-zinc-700 transition-all">
              <textarea
                ref={textareaRef}
                className="w-full bg-transparent text-zinc-100 pl-4 pr-4 py-4 text-[15px] focus:outline-none resize-none min-h-[56px] max-h-[40vh] placeholder:text-zinc-500"
                placeholder="Ask anything or request a code change..."
                value={input || ""}
                onChange={handleInputChange}
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onFormSubmit(e as any);
                  }
                }}
              />

              {/* Bottom Action Bar */}
              <div className="flex items-center justify-between px-3 pb-3 pt-1">
                <div className="flex items-center gap-1">
                  <button type="button" className="p-2 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 rounded-lg transition-colors" title="Attach file context">
                    <Paperclip className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={isLoading || !input?.trim()}
                  className="flex items-center justify-center p-2 rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 disabled:bg-zinc-800 disabled:text-zinc-500 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
            <div className="text-center mt-2 text-[11px] text-zinc-600">
              AI can make mistakes. Check important information.
            </div>
          </div>
        </div>

      </main>

      <style jsx global>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
      `}</style>
    </div>
  );
}

// --- Subcomponents for Rendering ---

/**
 * Renders Assistant messages, including Collapsible Reasoning and Code Blocks.
 */
function MessageContent({ content, reasoning }: { content: string, reasoning?: string }) {
  // Very basic regex to find markdown code blocks
  const parts = content.split(/```/g);

  return (
    <div className="space-y-4">
      {/* The Thinking Vault UI */}
      {reasoning && <ThinkingBlock reasoning={reasoning} />}

      {parts.length <= 1 ? (
        <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-200">{content}</div>
      ) : (
        parts.map((part, index) => {
          // Even indices are normal text, odd indices are code blocks
          if (index % 2 === 0) {
            return part.trim() ? <div key={index} className="whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-200">{part}</div> : null;
          }

          // It's a code block
          const newlineIndex = part.indexOf('\n');
          const languageInfo = newlineIndex !== -1 ? part.substring(0, newlineIndex).trim() : '';
          const code = newlineIndex !== -1 ? part.substring(newlineIndex + 1) : part;

          // Try to extract a filepath (e.g. `typescript src/index.ts`)
          const langParts = languageInfo.split(' ');
          const filepath = langParts.length > 1 ? langParts[1] : null;

          return (
            <CodeBlock
              key={index}
              language={langParts[0]}
              filepath={filepath}
              code={code.trimEnd()}
            />
          );
        })
      )}
    </div>
  );
}

function ThinkingBlock({ reasoning }: { reasoning: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="my-2 rounded-xl border border-zinc-800 bg-zinc-900/30 overflow-hidden text-sm">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 w-full px-4 py-2.5 text-left text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/50 transition-colors"
      >
        {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
        <span className="font-medium">Thinking Process</span>
      </button>

      {isOpen && (
        <div className="px-4 py-3 border-t border-zinc-800/50 bg-zinc-950/50">
          <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-zinc-500">
            {reasoning}
          </pre>
        </div>
      )}
    </div>
  );
}

/**
 * Code Block UI with the "Apply to File" Superpower integrated with the backend
 */
function CodeBlock({ language, filepath, code }: { language: string, filepath: string | null, code: string }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleApply = async () => {
    if (!filepath) {
      alert("No filepath specified. Ask the AI to provide a path (e.g., ```typescript app/page.tsx)");
      return;
    }

    setStatus('loading');

    try {
      const res = await fetch('/api/fs/patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: filepath, codeBlock: code })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to patch file');
      }

      setStatus('success');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (err: any) {
      console.error(err);
      setStatus('error');
      alert(err.message);
      setTimeout(() => setStatus('idle'), 3000);
    }
  };

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-3">
           <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
            {language || 'code'}
          </span>
          {filepath && (
            <span className="text-[13px] font-mono text-zinc-300">
              {filepath}
            </span>
          )}
        </div>

        {/* SUPERPOWER: Direct Apply UI connected to backend */}
        <button
          onClick={handleApply}
          disabled={status === 'loading'}
          className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
            status === 'success' ? 'bg-emerald-500/10 text-emerald-400' :
            status === 'error' ? 'bg-red-500/10 text-red-400' :
            'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
          }`}
        >
          {status === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {status === 'success' && <><Check className="w-3.5 h-3.5" /> Applied</>}
          {status === 'error' && 'Error'}
          {status === 'idle' && <><Play className="w-3.5 h-3.5" /> Apply to File</>}
        </button>
      </div>
      <div className="p-4 overflow-x-auto">
        <pre className="text-[14px] font-mono leading-relaxed text-zinc-300">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
