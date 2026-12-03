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
    <div className="flex-1 h-full flex flex-col bg-claude-bg dark:bg-[#212120] overflow-hidden relative">
      {/* Context Engine Toolbar */}
      <div className="px-8 py-3.5 border-b border-claude-border dark:border-[#33322E] bg-stone-100/80 dark:bg-[#1A1918] flex items-center justify-between text-xs text-claude-subtext dark:text-[#A8A79E] transition-colors">
        <div className="flex items-center gap-4 flex-wrap">
          <button
            type="button"
            onClick={handleInspectManifest}
            className="flex items-center gap-1.5 font-serif font-bold text-claude-text dark:text-[#F0EFEA] hover:text-claude-accent dark:hover:text-[#D97757] transition-colors cursor-pointer text-xs"
            title="Inspect Context Manifest"
          >
            <Layers className="w-4 h-4 text-claude-accent" />
            <span>Context Manifest</span>
          </button>

          {contextSegments?.actual_input_tokens > 0 && (
            <span className="hidden sm:inline-block font-mono bg-white dark:bg-[#2B2A27] px-2.5 py-0.5 rounded-md border border-stone-200 dark:border-[#383733] text-stone-700 dark:text-[#F0EFEA] text-xs font-semibold">
              {contextSegments.actual_input_tokens.toLocaleString()} / {contextSegments.input_token_budget.toLocaleString()} tokens
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleInspectManifest}
            className="flex items-center gap-1.5 text-claude-accent dark:text-[#D97757] hover:underline font-serif font-bold text-xs cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Inspect Engine Details</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.length === 0 ? (
            <div className="h-[60vh] flex flex-col items-center justify-center text-center px-4">
              <div className="flex items-center justify-center gap-3 mb-3">
                <svg className="w-8 h-8 text-[#D97757] shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2a1 1 0 0 1 1 1v4.07a1 1 0 0 1-2 0V3a1 1 0 0 1 1-1zm0 15a1 1 0 0 1 1 1v3a1 1 0 0 1-2 0v-3a1 1 0 0 1 1-1zm8.485-9.485a1 1 0 0 1 0 1.414l-2.878 2.878a1 1 0 0 1-1.414-1.414l2.878-2.878a1 1 0 0 1 1.414 0zm-13.435 7.07a1 1 0 0 1 0 1.415l-2.879 2.878a1 1 0 1 1-1.414-1.414l2.878-2.879a1 1 0 0 1 1.415 0zm14.95 2.415a1 1 0 0 1-1.414 0l-2.878-2.879a1 1 0 0 1 1.414-1.414l2.878 2.879a1 1 0 0 1 0 1.414zm-14.95-7.07a1 1 0 0 1-1.415 0L2.757 8.515a1 1 0 0 1 1.414-1.414l2.879 2.878a1 1 0 0 1 0 1.415zM22 12a1 1 0 0 1-1 1h-4.07a1 1 0 0 1 0-2H21a1 1 0 0 1 1 1zM7.07 12a1 1 0 0 1-1 1H2a1 1 0 0 1 0-2h4.07a1 1 0 0 1 1 1z" />
                </svg>
                <h2 className="text-3xl md:text-4xl font-serif font-normal text-claude-text dark:text-[#F0EFEA] tracking-tight">
                  How can ContextFlow help you think today?
                </h2>
              </div>
              <p className="mt-2 text-base text-claude-subtext dark:text-[#A8A79E] max-w-lg leading-relaxed font-sans">
                Start a conversation. ContextFlow dynamically balances recent messages, summaries, and semantic memory while keeping your context window focused.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 max-w-xl w-full">
                {[
                  "Design an event-driven microservices architecture",
                  "Compare PostgreSQL vs MongoDB for high-throughput analytics",
                  "Evaluate Groq Llama 3 vs Gemini for reasoning",
                  "Draft a technical spec with branching hypotheses"
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => onSendMessage(prompt)}
                    className="p-4 text-left rounded-2xl border border-claude-border dark:border-[#383733] bg-white dark:bg-[#2B2A27] hover:bg-stone-50 dark:hover:bg-[#34332F] transition-all font-sans font-medium text-sm text-claude-text dark:text-[#F0EFEA] hover:border-claude-accent/40 shadow-xs hover:shadow-sm group cursor-pointer"
                  >
                    <span className="group-hover:text-claude-accent dark:group-hover:text-[#D97757] transition-colors">{prompt}</span>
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
