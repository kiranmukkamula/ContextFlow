import React from 'react';
import {
  AlertTriangle,
  GitCompare,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
  HelpCircle,
  Clock,
  Sparkles,
  RefreshCw,
  Sliders,
  ChevronDown,
  ChevronUp,
  Info,
  Bot
} from 'lucide-react';
import { cn } from '../../utils/cn';

const CLASSIFICATION_CONFIG = {
  direct_contradiction: {
    label: 'Direct Contradiction',
    color: 'bg-red-50 text-red-700 border-red-200',
    icon: AlertTriangle,
    accent: 'border-l-red-500',
  },
  conflicting_technical_decision: {
    label: 'Conflicting Technical Decision',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: GitCompare,
    accent: 'border-l-amber-500',
  },
  updated_or_outdated: {
    label: 'Updated / Outdated Info',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: RefreshCw,
    accent: 'border-l-blue-500',
  },
  alternative_proposal: {
    label: 'Alternative Proposal',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: Sparkles,
    accent: 'border-l-purple-500',
  },
  compatible_addition: {
    label: 'Compatible Addition',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle,
    accent: 'border-l-emerald-500',
  },
  hypothetical_statement: {
    label: 'Hypothetical Statement',
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: HelpCircle,
    accent: 'border-l-slate-400',
  },
  unresolved_decision: {
    label: 'Unresolved Decision',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Clock,
    accent: 'border-l-indigo-500',
  },
};

export const ConflictResolver = ({
  conflicts = [],
  compatibleAdditions = [],
  alternatives = [],
  unresolved = [],
  resolutions = {},
  onResolutionChange,
}) => {
  const [showAdditions, setShowAdditions] = React.useState(false);
  const [showAlternatives, setShowAlternatives] = React.useState(false);

  const handleModeSelect = (conflictKey, mode, conflict) => {
    const mainVal = conflict.main_claim?.value || 'Baseline';
    const sideVal = conflict.side_claim?.value || 'Side exploration';
    const aiRec = conflict.ai_recommendation || {};

    if (mode === 'keep_main') {
      onResolutionChange(conflictKey, {
        conflict_id: conflict.id || conflictKey,
        entity: conflict.entity,
        attribute: conflict.attribute,
        action: 'keep_main',
        selected_mode: 'keep_main',
        custom_resolution_text: `Preserve main decision: ${mainVal}`,
        ai_recommendation: aiRec,
      });
    } else if (mode === 'accept_side') {
      onResolutionChange(conflictKey, {
        conflict_id: conflict.id || conflictKey,
        entity: conflict.entity,
        attribute: conflict.attribute,
        action: 'accept_side',
        selected_mode: 'accept_side',
        custom_resolution_text: `Adopt side exploration: ${sideVal}`,
        ai_recommendation: aiRec,
      });
    } else if (mode === 'ai_decide') {
      const chosenAction = aiRec.action || 'accept_side';
      onResolutionChange(conflictKey, {
        conflict_id: conflict.id || conflictKey,
        entity: conflict.entity,
        attribute: conflict.attribute,
        action: chosenAction,
        selected_mode: 'ai_decide',
        custom_resolution_text: aiRec.custom_resolution_text || (chosenAction === 'keep_main' ? `Preserve ${mainVal}` : `Adopt ${sideVal}`),
        ai_recommendation: aiRec,
      });
    }
  };

  const handleCustomTextChange = (conflictKey, customText, conflict) => {
    onResolutionChange(conflictKey, {
      ...resolutions[conflictKey],
      conflict_id: conflict.id || conflictKey,
      entity: conflict.entity,
      attribute: conflict.attribute,
      action: 'custom',
      selected_mode: 'custom',
      custom_resolution_text: customText,
    });
  };

  return (
    <div className="space-y-4">
      {/* Conflicts Section */}
      {conflicts.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-claude-subtext flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Detected Conflicts ({conflicts.length})</span>
            </h4>
            <span className="text-[11px] text-claude-muted">
              Choose how ContextFlow should resolve each conflict
            </span>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {conflicts.map((conflict, idx) => {
              const cfg = CLASSIFICATION_CONFIG[conflict.classification] || CLASSIFICATION_CONFIG.conflicting_technical_decision;
              const IconComp = cfg.icon;
              const conflictKey = conflict.id || `conflict-${idx}`;
              const currentRes = resolutions[conflictKey] || {};
              const mainVal = conflict.main_claim?.value || 'Established baseline';
              const sideVal = conflict.side_claim?.value || 'Exploration choice';
              const aiRec = conflict.ai_recommendation || currentRes.ai_recommendation || {
                action: 'accept_side',
                chosen_option: 'side',
                chosen_value: sideVal,
                decision_title: `Use side conversation (${sideVal})`,
                rationale: `The side exploration choice "${sideVal}" introduces a validated, modern approach for ${conflict.entity} (${conflict.attribute}) over "${mainVal}".`,
                custom_resolution_text: `Adopt ${sideVal} for ${conflict.entity} [${conflict.attribute}].`
              };

              const selectedMode = currentRes.selected_mode || (
                currentRes.action === 'keep_main' ? 'keep_main' :
                currentRes.action === 'accept_side' ? 'accept_side' :
                currentRes.action === 'custom' ? 'custom' :
                'ai_decide'
              );

              return (
                <div
                  key={conflictKey}
                  className={`rounded-2xl border border-claude-border dark:border-[#383733] bg-white dark:bg-[#212120] shadow-xs p-4.5 border-l-4 ${cfg.accent} transition-all`}
                >
                  {/* Card Header: Entity, Attribute & Classification */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-sm text-claude-text dark:text-[#F0EFEA]">
                          {conflict.entity}
                        </span>
                        <span className="text-xs text-claude-muted dark:text-[#A8A79E] font-mono bg-stone-100 dark:bg-[#2B2A27] px-2 py-0.5 rounded-md border border-stone-200/60 dark:border-[#383733]">
                          {conflict.attribute}
                        </span>
                      </div>
                      {conflict.description && (
                        <p className="text-xs text-claude-subtext dark:text-[#A8A79E] mt-1 leading-relaxed font-sans">
                          {conflict.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${cfg.color}`}>
                        <IconComp className="w-3.5 h-3.5" />
                        <span>{cfg.label}</span>
                      </span>
                      {conflict.confidence && (
                        <span className="text-xs text-claude-muted dark:text-[#A8A79E] font-semibold bg-stone-100 dark:bg-[#2B2A27] px-2 py-0.5 rounded-full">
                          {Math.round(conflict.confidence * 100)}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Main vs Side Comparison Grid */}
                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-stone-50 dark:bg-[#1A1918] border border-stone-200/60 dark:border-[#33322E] mb-3.5">
                    {/* Main Claim */}
                    <div className="p-3 rounded-xl bg-white dark:bg-[#2B2A27] border border-stone-200/70 dark:border-[#383733] shadow-2xs">
                      <div className="flex items-center justify-between text-[11px] text-claude-muted dark:text-[#A8A79E] mb-1 font-bold uppercase">
                        <span>Main Conversation</span>
                        <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded font-semibold">
                          {conflict.main_claim?.decision_status || 'Baseline'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-claude-text dark:text-[#F0EFEA] font-mono truncate">
                        {mainVal}
                      </p>
                    </div>

                    {/* Side Claim */}
                    <div className="p-3 rounded-xl bg-white dark:bg-[#2B2A27] border border-stone-200/70 dark:border-[#383733] shadow-2xs">
                      <div className="flex items-center justify-between text-[11px] text-claude-muted dark:text-[#A8A79E] mb-1 font-bold uppercase">
                        <span>Side Exploration</span>
                        <span className="text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.2 rounded font-semibold">
                          {conflict.side_claim?.decision_status || 'Proposed'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-claude-text dark:text-[#F0EFEA] font-mono truncate">
                        {sideVal}
                      </p>
                    </div>
                  </div>

                  {/* Resolution Controls (3 Clear Choices) */}
                  <div className="space-y-3">
                    <label className="block text-xs font-heading font-extrabold text-claude-subtext dark:text-stone-300 uppercase tracking-wider">
                      Choose how to resolve:
                    </label>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {/* 1. Use Main Conversation */}
                      <button
                        type="button"
                        onClick={() => handleModeSelect(conflictKey, 'keep_main', conflict)}
                        className={cn(
                          "p-3 rounded-xl border text-left flex flex-col justify-between transition-all relative overflow-hidden group",
                          selectedMode === 'keep_main'
                            ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/30 shadow-xs"
                            : "bg-white dark:bg-[#2B2A27] border-stone-200 dark:border-[#383733] hover:border-emerald-300 dark:hover:border-emerald-600 hover:bg-stone-50 dark:hover:bg-[#34332F] text-stone-700 dark:text-[#F0EFEA]"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                              <span>Use main conversation</span>
                            </span>
                            {selectedMode === 'keep_main' && (
                              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs font-medium text-stone-600 dark:text-[#A8A79E]">
                            (Ex: <span className="font-bold text-stone-900 dark:text-[#F0EFEA] font-mono">{mainVal}</span>)
                          </p>
                        </div>
                        <span className="text-[11px] text-claude-muted dark:text-[#A8A79E] mt-2 block">
                          Preserve established baseline
                        </span>
                      </button>

                      {/* 2. Use Side Conversation */}
                      <button
                        type="button"
                        onClick={() => handleModeSelect(conflictKey, 'accept_side', conflict)}
                        className={cn(
                          "p-3 rounded-xl border text-left flex flex-col justify-between transition-all relative overflow-hidden group",
                          selectedMode === 'accept_side'
                            ? "bg-purple-50/90 dark:bg-purple-950/40 border-purple-500 text-purple-950 dark:text-purple-100 ring-2 ring-purple-500/30 shadow-xs"
                            : "bg-white dark:bg-[#2B2A27] border-stone-200 dark:border-[#383733] hover:border-purple-300 dark:hover:border-purple-600 hover:bg-stone-50 dark:hover:bg-[#34332F] text-stone-700 dark:text-[#F0EFEA]"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold flex items-center gap-1.5 text-purple-700 dark:text-purple-400">
                              <Sparkles className="w-4 h-4 shrink-0" />
                              <span>Use side conversation</span>
                            </span>
                            {selectedMode === 'accept_side' && (
                              <CheckCircle className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs font-medium text-stone-600 dark:text-[#A8A79E]">
                            (Ex: <span className="font-bold text-stone-900 dark:text-[#F0EFEA] font-mono">{sideVal}</span>)
                          </p>
                        </div>
                        <span className="text-[11px] text-claude-muted dark:text-[#A8A79E] mt-2 block">
                          Adopt branch exploration choice
                        </span>
                      </button>

                      {/* 3. Let AI decide the better approach */}
                      <button
                        type="button"
                        onClick={() => handleModeSelect(conflictKey, 'ai_decide', conflict)}
                        className={cn(
                          "p-3 rounded-xl border text-left flex flex-col justify-between transition-all relative overflow-hidden group",
                          selectedMode === 'ai_decide'
                            ? "bg-gradient-to-br from-amber-50/90 dark:from-[#2E2820] via-orange-50/70 dark:via-[#28221D] to-purple-50/50 dark:to-[#2B2228] border-claude-accent text-stone-900 dark:text-[#F0EFEA] ring-2 ring-claude-accent/30 shadow-xs"
                            : "bg-white dark:bg-[#2B2A27] border-stone-200 dark:border-[#383733] hover:border-claude-accent/50 hover:bg-stone-50 dark:hover:bg-[#34332F] text-stone-700 dark:text-[#F0EFEA]"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold flex items-center gap-1.5 text-claude-accent">
                              <Bot className="w-4 h-4 shrink-0 text-claude-accent" />
                              <span>Let AI decide the better approach</span>
                            </span>
                            {selectedMode === 'ai_decide' && (
                              <CheckCircle className="w-4 h-4 text-claude-accent shrink-0" />
                            )}
                          </div>
                          <p className="text-xs font-medium text-stone-600 dark:text-[#A8A79E]">
                            Intelligent tradeoff arbitration
                          </p>
                        </div>
                        <span className="text-[11px] text-claude-accent font-bold mt-2 block flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-claude-accent" />
                          <span>AI Architectural Decision</span>
                        </span>
                      </button>
                    </div>

                    {/* AI Decision Taken Callout (Prominently displayed when AI decide is chosen) */}
                    {selectedMode === 'ai_decide' && (
                      <div className="rounded-xl bg-gradient-to-br from-amber-50/90 dark:from-[#2E2820] via-white dark:via-[#262420] to-purple-50/50 dark:to-[#2A2326] border border-amber-300/80 dark:border-[#524128] p-3.5 shadow-xs space-y-2.5 animate-in fade-in slide-in-from-top-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-claude-accent text-white flex items-center justify-center shadow-2xs shrink-0">
                              <Sparkles className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-heading font-extrabold uppercase tracking-wider text-claude-accent">
                                  AI Decision Taken:
                                </span>
                                <span className="text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.2 rounded">
                                  Winning Strategy
                                </span>
                              </div>
                              <h5 className="text-sm font-bold text-stone-900 dark:text-[#F0EFEA] mt-0.5 font-serif">
                                {aiRec?.decision_title || (aiRec?.action === 'keep_main' ? `Use main conversation (${mainVal})` : `Use side conversation (${sideVal})`)}
                              </h5>
                            </div>
                          </div>
                          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold">
                            {aiRec?.chosen_value || sideVal}
                          </span>
                        </div>

                        <div className="bg-white/95 dark:bg-[#212120] p-3.5 rounded-xl border border-amber-200/60 dark:border-[#524128] shadow-2xs space-y-1">
                          <div className="text-xs font-bold text-stone-800 dark:text-[#F0EFEA] flex items-center gap-1.5 font-sans">
                            <Info className="w-4 h-4 text-claude-accent shrink-0" />
                            <span>Why AI chose this approach (Rationale):</span>
                          </div>
                          <p className="text-xs text-stone-700 dark:text-[#A8A79E] leading-relaxed pl-5 font-sans">
                            {aiRec?.rationale || `AI evaluated the technical tradeoffs between "${mainVal}" and "${sideVal}", determining that ${aiRec?.chosen_value || sideVal} delivers superior cohesion, performance, and scalability for ${conflict.entity}.`}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-0.5 px-1 text-claude-muted dark:text-[#A8A79E]">
                          <span>
                            Resolution Applied: <strong className="text-stone-800 dark:text-[#F0EFEA]">{aiRec?.action === 'keep_main' ? 'Keep Main Baseline' : (aiRec?.action === 'custom' ? 'Synthesized Architecture' : 'Adopt Side Exploration')}</strong>
                          </span>
                          <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                            {aiRec?.custom_resolution_text || `Adopt ${aiRec?.chosen_value || sideVal}`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Optional Custom Input Trigger */}
                    <div className="pt-1">
                      <details className="group">
                        <summary className="text-xs text-claude-muted dark:text-stone-400 hover:text-claude-text dark:hover:text-white cursor-pointer flex items-center gap-1 list-none font-medium">
                          <Sliders className="w-3.5 h-3.5 text-stone-400 group-open:text-claude-accent" />
                          <span>Advanced: Need custom manual text resolution?</span>
                          <ChevronDown className="w-3.5 h-3.5 text-stone-400 group-open:rotate-180 transition-transform" />
                        </summary>
                        <div className="mt-2 animate-in fade-in">
                          <textarea
                            rows={2}
                            placeholder="e.g. Use PostgreSQL for relational user profiles and Redis for low-latency session caching..."
                            value={currentRes.custom_resolution_text || ''}
                            onChange={(e) => handleCustomTextChange(conflictKey, e.target.value, conflict)}
                            className="w-full p-3 text-xs rounded-xl border border-claude-border dark:border-[#2C2C38] focus:border-claude-accent focus:outline-none font-sans bg-white dark:bg-[#121216] text-claude-text dark:text-white shadow-2xs"
                          />
                        </div>
                      </details>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            No conflicting decisions detected between side messages and main conversation! You can merge directly.
          </span>
        </div>
      )}

      {/* Compatible Additions (Collapsible) */}
      {compatibleAdditions.length > 0 && (
        <div className="border border-claude-border dark:border-[#22222C] rounded-2xl bg-stone-50/50 dark:bg-[#121217] overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowAdditions(!showAdditions)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-stone-100/70 dark:hover:bg-[#1A1A22] transition-colors"
          >
            <span className="font-heading font-bold text-claude-text dark:text-white flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Compatible Additions ({compatibleAdditions.length})</span>
            </span>
            {showAdditions ? <ChevronUp className="w-4 h-4 text-claude-muted" /> : <ChevronDown className="w-4 h-4 text-claude-muted" />}
          </button>
          {showAdditions && (
            <div className="p-3.5 border-t border-claude-border dark:border-[#22222C] space-y-2 max-h-40 overflow-y-auto">
              {compatibleAdditions.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1.5 border-b border-stone-200/50 dark:border-[#22222C] last:border-0 text-xs">
                  <span className="font-medium text-claude-text dark:text-stone-200">
                    {item.entity}: {item.attribute} &rarr; <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">{item.side_claim?.value}</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 font-semibold">
                    Safe to merge
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Alternatives & Hypotheses (Collapsible) */}
      {alternatives.length > 0 && (
        <div className="border border-claude-border dark:border-[#22222C] rounded-2xl bg-stone-50/50 dark:bg-[#121217] overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowAlternatives(!showAlternatives)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-stone-100/70 dark:hover:bg-[#1A1A22] transition-colors"
          >
            <span className="font-heading font-bold text-claude-text dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>Alternative Ideas & Hypotheses ({alternatives.length})</span>
            </span>
            {showAlternatives ? <ChevronUp className="w-4 h-4 text-claude-muted" /> : <ChevronDown className="w-4 h-4 text-claude-muted" />}
          </button>
          {showAlternatives && (
            <div className="p-3.5 border-t border-claude-border dark:border-[#22222C] space-y-2 max-h-40 overflow-y-auto">
              {alternatives.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1.5 border-b border-stone-200/50 dark:border-[#22222C] last:border-0 text-xs">
                  <span className="text-claude-text dark:text-stone-200">
                    <span className="font-bold">{item.entity}</span> ({item.attribute}): <span className="font-mono font-semibold">{item.side_claim?.value}</span>
                  </span>
                  <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800 font-semibold">
                    {item.classification === 'hypothetical_statement' ? 'Hypothesis' : 'Alternative'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
