'use client';

import { useChat } from '@ai-sdk/react';
import { useEffect, useState, useRef } from 'react';
import { Send, Loader2, Play, TerminalSquare, Check } from 'lucide-react';

export default function ChatPage() {
  const [workspaceTree, setWorkspaceTree] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
    append
  } = useChat({
    api: '/api/chat',
    // Inject the workspace tree into the initial message request if it's empty
    initialMessages: [],
  });

  // Custom submit handler to inject invisible context on the FIRST message
  const onFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim()) return;

    if (messages.length === 0 && workspaceTree) {
      // Invisible Context Injection: Add a system prompt element to the user's first message
      // This way, the AI knows the codebase structure immediately.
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

      // We manually clear the input since we bypassed handleSubmit
      handleInputChange({ target: { value: '' } } as any);
    } else {
      // Normal flow for subsequent messages
      handleSubmit(e);
    }
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-zinc-800">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-zinc-900/50 bg-zinc-950/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2">
          <TerminalSquare className="w-5 h-5 text-zinc-400" />
          <h1 className="text-sm font-medium tracking-tight">AI Developer</h1>
        </div>
        {workspaceTree && (
          <div className="text-xs text-zinc-500 font-mono flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500/80"></span>
            Workspace Connected
          </div>
        )}
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-3xl mx-auto space-y-8 pb-12">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[50vh] text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 flex items-center justify-center border border-zinc-800">
                <TerminalSquare className="w-6 h-6 text-zinc-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-zinc-200">How can I help you build?</h2>
                <p className="text-sm text-zinc-500 mt-1 max-w-sm">I have full access to your workspace. Ask me to create files, refactor code, or explain logic.</p>
              </div>
            </div>
          ) : (
            messages.map((message) => {
              // Hide the invisible system-reminder from the UI if it exists in the first user message
              const displayContent = message.role === 'user' && message.content.includes('<system-reminder>')
                ? message.content.split('</system-reminder>')[1]?.trim() || message.content
                : message.content;

              return (
                <div key={message.id} className={`flex flex-col ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`
                    max-w-[90%] md:max-w-[85%] rounded-2xl px-5 py-3.5
                    ${message.role === 'user'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-transparent text-zinc-300'
                    }
                  `}>
                    {message.role === 'assistant' && (
                      <div className="font-mono text-xs text-zinc-500 mb-2 font-medium tracking-wider">AI</div>
                    )}

                    {/* Basic Markdown Rendering (In production, use react-markdown) */}
                    {message.role === 'assistant' ? (
                      <MessageContent content={displayContent} />
                    ) : (
                      <div className="whitespace-pre-wrap text-sm leading-relaxed">{displayContent}</div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {/* Thinking State UI */}
          {isLoading && messages[messages.length - 1]?.role === 'user' && (
            <div className="flex flex-col items-start">
              <div className="bg-transparent text-zinc-400 px-5 py-3.5 flex items-center gap-3">
                <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
                <span className="text-sm font-mono tracking-tight animate-pulse">Thinking & Reasoning...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <div className="p-4 md:p-6 bg-zinc-950 border-t border-zinc-900/50">
        <div className="max-w-3xl mx-auto relative group">
          <form onSubmit={onFormSubmit} className="relative flex items-end">
            <textarea
              className="w-full bg-zinc-900/50 border border-zinc-800 text-zinc-100 rounded-2xl pl-5 pr-14 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-700 resize-none min-h-[56px] max-h-48 transition-all"
              placeholder="Ask anything or request a code change..."
              value={input}
              onChange={handleInputChange}
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onFormSubmit(e as any);
                }
              }}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="absolute right-2 bottom-2 p-2.5 rounded-xl bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 disabled:bg-zinc-800 disabled:text-zinc-500 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// --- Subcomponents for Rendering ---

/**
 * A lightweight component to render Assistant messages, specifically looking for code blocks
 * to attach the "Apply to File" Superpower UI.
 */
function MessageContent({ content }: { content: string }) {
  // Very basic regex to find markdown code blocks
  const parts = content.split(/```/g);

  if (parts.length <= 1) {
    return <div className="whitespace-pre-wrap text-sm leading-relaxed">{content}</div>;
  }

  return (
    <div className="space-y-4">
      {parts.map((part, index) => {
        // Even indices are normal text, odd indices are code blocks
        if (index % 2 === 0) {
          return part.trim() ? <div key={index} className="whitespace-pre-wrap text-sm leading-relaxed">{part}</div> : null;
        }

        // It's a code block
        const newlineIndex = part.indexOf('\n');
        const languageInfo = newlineIndex !== -1 ? part.substring(0, newlineIndex).trim() : '';
        const code = newlineIndex !== -1 ? part.substring(newlineIndex + 1) : part;

        // Try to extract a filepath if the AI provided one (e.g. `typescript src/index.ts`)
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
      })}
    </div>
  );
}

/**
 * Code Block UI with the "Apply to File" Superpower
 */
function CodeBlock({ language, filepath, code }: { language: string, filepath: string | null, code: string }) {
  const [applied, setApplied] = useState(false);

  const handleApply = async () => {
    if (!filepath) {
      alert("No filepath specified by the AI. Cannot auto-apply.");
      return;
    }

    // In a full implementation, this would call a backend tool (e.g. /api/patch)
    // to actually write to the local filesystem.
    console.log(`Applying code to ${filepath}...`);

    setApplied(true);
    setTimeout(() => setApplied(false), 2000);
  };

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950">
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800">
        <span className="text-xs font-mono text-zinc-400">
          {filepath || language || 'code'}
        </span>

        {/* SUPERPOWER: Direct Apply UI */}
        <button
          onClick={handleApply}
          className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md transition-colors ${
            applied
              ? 'bg-emerald-500/10 text-emerald-400'
              : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
          }`}
        >
          {applied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Applied
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Apply to File
            </>
          )}
        </button>
      </div>
      <div className="p-4 overflow-x-auto">
        <pre className="text-[13px] font-mono leading-relaxed text-zinc-300">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
