import React, { useRef, useEffect, useState, Suspense, lazy } from 'react';
import { Sparkles, GitFork, Info, Layers, Eye } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import { ChatComposer } from './ChatComposer';

const ContextInspectionModal = lazy(() =>
  import('./ContextInspectionModal').then((m) => ({ default: m.ContextInspectionModal }))
);

export const ChatWindow = ({
  messages = [],
  isLoading = false,
  contextSegments = null,
  onSendMessage,
  onForkFromMessage,
  onRestoreMessage,
  onUnrestoreMessage,
  onOpenCapsule,
}) => {
  const messagesEndRef = useRef(null);
  const [inspectionState, setInspectionState] = useState({
    isOpen: false,
    message: null,
    contextState: 'green',
    contextReason: '',
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleInspectMessage = (msg) => {
    const mid = strOrVal(msg.id);
    const msgState = contextSegments?.message_states?.[mid] || {};
    const stateColor = msgState.contextState || msg.contextState || 'green';
    const reason = msgState.contextReason || msg.contextReason || 'Direct user input.';

    setInspectionState({
      isOpen: true,
      message: msg,
      contextState: stateColor,
      contextReason: reason,
    });
  };

  const handleInspectManifest = () => {
    setInspectionState({
      isOpen: true,
      message: messages[messages.length - 1] || null,
      contextState: 'green',
      contextReason: 'Viewing full Context Manifest overview.',
    });
  };

  const strOrVal = (val) => String(val || '');

  // Check if inspected message is pinned/restored
  const restoredItem = contextSegments?.restorations?.find(
    (r) => strOrVal(r.message) === strOrVal(inspectionState.message?.id)
  );

  return (
    <div className="flex-1 h-full flex flex-col bg-claude-bg overflow-hidden relative">
      {/* Context Status Legend Banner */}
      <div className="px-6 py-2 border-b border-claude-border/60 dark:border-[#282830] bg-stone-100/60 dark:bg-[#16161A] flex items-center justify-between text-[11px] text-claude-subtext dark:text-stone-400">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleInspectManifest}
            className="flex items-center gap-1 font-heading font-semibold text-claude-text dark:text-stone-200 hover:text-claude-accent dark:hover:text-[#E37E5A] transition-colors cursor-pointer"
            title="Inspect Context Manifest"
          >
            <Layers className="w-3.5 h-3.5 text-claude-accent" />
            <span>Context Manifest:</span>
          </button>

          <div className="flex items-center gap-1.5 font-medium" title="Directly included in current LLM context">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Direct</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium" title="Represented through compressed summary">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span>Summarized</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium" title="Excluded to respect token budget">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Excluded</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium" title="Cross-retrieved memory or merged patch">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            <span>Retrieved</span>
          </div>

          {contextSegments?.actual_input_tokens > 0 && (
            <span className="hidden sm:inline-block font-mono bg-white dark:bg-[#202026] px-2 py-0.5 rounded border border-stone-200 dark:border-[#33333F] text-stone-700 dark:text-stone-300">
              {contextSegments.actual_input_tokens.toLocaleString()} / {contextSegments.input_token_budget.toLocaleString()} tokens
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[10px] text-claude-muted">
          <button
            type="button"
            onClick={handleInspectManifest}
            className="hidden sm:flex items-center gap-1 text-claude-accent hover:underline font-heading font-semibold text-[11px] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Inspect Engine Details</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-3">
          {messages.length === 0 ? (
            <div className="h-[60vh] flex flex-col items-center justify-center text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/50 text-claude-accent flex items-center justify-center mb-4 shadow-xs">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-heading font-bold text-claude-text dark:text-white tracking-tight">
                How can ContextFlow help you think today?
              </h2>
              <p className="mt-2 text-xs text-claude-subtext dark:text-stone-400 max-w-md leading-relaxed font-sans">
                Start a conversation. ContextFlow dynamically balances recent messages, summaries, and semantic memory while keeping your context window focused.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-8 max-w-lg w-full">
                {[
                  "Design an event-driven microservices architecture",
                  "Compare PostgreSQL vs MongoDB for high-throughput analytics",
                  "Evaluate Groq Llama 3 vs Gemini for reasoning",
                  "Draft a technical spec with branching hypotheses"
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => onSendMessage(prompt)}
                    className="p-3 text-left rounded-xl border border-claude-border dark:border-[#2F2F38] bg-white dark:bg-[#1E1E24] hover:bg-stone-50 dark:hover:bg-[#272730] transition-all font-heading font-semibold text-xs text-claude-text dark:text-[#EDEDF0] hover:border-claude-accent/30 shadow-2xs hover:shadow-xs group cursor-pointer"
                  >
                    <span className="group-hover:text-claude-accent transition-colors">{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const mid = strOrVal(msg.id);
              const segmentState = contextSegments?.message_states?.[mid];
              const effectiveState = segmentState?.contextState || msg.contextState || 'green';
              const effectiveReason = segmentState?.contextReason || msg.contextReason;
              const isPinned = Boolean(
                contextSegments?.restorations?.some((r) => strOrVal(r.message) === mid)
              );

              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  contextState={effectiveState}
                  contextReason={effectiveReason}
                  isRestored={isPinned}
                  onForkFromHere={onForkFromMessage}
                  onInspectContext={handleInspectMessage}
                />
              );
            })
          )}

          {isLoading && (
            <div className="flex items-center gap-3 py-3 px-4 rounded-xl">
              <div className="w-7 h-7 rounded-lg bg-claude-accent text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-claude-muted">
                <span className="w-1.5 h-1.5 rounded-full bg-claude-accent animate-ping" />
                <span>ContextFlow is reasoning...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Composer at Bottom */}
      <ChatComposer
        onSendMessage={onSendMessage}
        isLoading={isLoading}
        onOpenCapsule={onOpenCapsule}
      />

      {/* Context Inspection Modal lazy loaded */}
      <Suspense fallback={null}>
        {inspectionState.isOpen && (
          <ContextInspectionModal
            isOpen={inspectionState.isOpen}
            onClose={() => setInspectionState((prev) => ({ ...prev, isOpen: false }))}
            message={inspectionState.message}
            contextState={inspectionState.contextState}
            contextReason={inspectionState.contextReason}
            manifestData={contextSegments}
            activeSummary={contextSegments?.active_summary}
            isRestored={Boolean(restoredItem)}
            restorationId={restoredItem?.id}
            onRestoreContext={onRestoreMessage}
            onUnrestoreContext={onUnrestoreMessage}
          />
        )}
      </Suspense>
    </div>
  );
};
