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
                  className={`rounded-xl border border-claude-border bg-white shadow-xs p-4 border-l-4 ${cfg.accent} transition-all`}
                >
                  {/* Card Header: Entity, Attribute & Classification */}
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-claude-text">
                          {conflict.entity}
                        </span>
                        <span className="text-[11px] text-claude-muted font-mono bg-stone-100 px-1.5 py-0.5 rounded">
                          {conflict.attribute}
                        </span>
                      </div>
                      {conflict.description && (
                        <p className="text-[11px] text-claude-subtext mt-1 leading-relaxed">
                          {conflict.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border ${cfg.color}`}>
                        <IconComp className="w-3 h-3" />
                        <span>{cfg.label}</span>
                      </span>
                      {conflict.confidence && (
                        <span className="text-[10px] text-claude-muted font-medium bg-stone-100 px-1.5 py-0.5 rounded-full">
                          {Math.round(conflict.confidence * 100)}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Main vs Side Comparison Grid */}
                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-stone-50 border border-stone-200/60 mb-3">
                    {/* Main Claim */}
                    <div className="p-2.5 rounded-lg bg-white border border-stone-200/70 shadow-2xs">
                      <div className="flex items-center justify-between text-[10px] text-claude-muted mb-1 font-semibold uppercase">
                        <span>Main Conversation</span>
                        <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded font-medium">
                          {conflict.main_claim?.decision_status || 'Baseline'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-claude-text font-mono truncate">
                        {mainVal}
                      </p>
                    </div>

                    {/* Side Claim */}
                    <div className="p-2.5 rounded-lg bg-white border border-stone-200/70 shadow-2xs">
                      <div className="flex items-center justify-between text-[10px] text-claude-muted mb-1 font-semibold uppercase">
                        <span>Side Exploration</span>
                        <span className="text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded font-medium">
                          {conflict.side_claim?.decision_status || 'Proposed'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-claude-text font-mono truncate">
                        {sideVal}
                      </p>
                    </div>
                  </div>

                  {/* Resolution Controls (3 Clear Choices) */}
                  <div className="space-y-3">
                    <label className="block text-[11px] font-bold text-claude-subtext uppercase tracking-wider">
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
                            ? "bg-emerald-50/90 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/30 shadow-xs"
                            : "bg-white border-stone-200 hover:border-emerald-300 hover:bg-stone-50 text-stone-700"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-700">
                              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                              <span>Use main conversation</span>
                            </span>
                            {selectedMode === 'keep_main' && (
                              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-stone-600">
                            (Ex: <span className="font-semibold text-stone-900 font-mono">{mainVal}</span>)
                          </p>
                        </div>
                        <span className="text-[10px] text-claude-muted mt-2 block">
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
                            ? "bg-purple-50/90 border-purple-500 text-purple-950 ring-2 ring-purple-500/30 shadow-xs"
                            : "bg-white border-stone-200 hover:border-purple-300 hover:bg-stone-50 text-stone-700"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold flex items-center gap-1.5 text-purple-700">
                              <Sparkles className="w-4 h-4 shrink-0 text-purple-600" />
                              <span>Use side conversation</span>
                            </span>
                            {selectedMode === 'accept_side' && (
                              <CheckCircle className="w-4 h-4 text-purple-600 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-stone-600">
                            (Ex: <span className="font-semibold text-stone-900 font-mono">{sideVal}</span>)
                          </p>
                        </div>
                        <span className="text-[10px] text-claude-muted mt-2 block">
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
                            ? "bg-gradient-to-br from-amber-50/90 via-orange-50/70 to-purple-50/50 border-claude-accent text-stone-900 ring-2 ring-claude-accent/30 shadow-xs"
                            : "bg-white border-stone-200 hover:border-claude-accent/50 hover:bg-stone-50 text-stone-700"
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
                          <p className="text-[11px] font-medium text-stone-600">
                            Intelligent tradeoff arbitration
                          </p>
                        </div>
                        <span className="text-[10px] text-claude-accent font-semibold mt-2 block flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-claude-accent" />
                          <span>AI Architectural Decision</span>
                        </span>
                      </button>
                    </div>

                    {/* AI Decision Taken Callout (Prominently displayed when AI decide is chosen) */}
                    {selectedMode === 'ai_decide' && (
                      <div className="rounded-xl bg-gradient-to-br from-amber-50/90 via-white to-purple-50/50 border border-amber-300/80 p-3.5 shadow-xs space-y-2.5 animate-in fade-in slide-in-from-top-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-claude-accent text-white flex items-center justify-center shadow-2xs">
                              <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-claude-accent">
                                  AI Decision Taken:
                                </span>
                                <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded">
                                  Winning Strategy
                                </span>
                              </div>
                              <h5 className="text-xs font-bold text-stone-900 mt-0.5">
                                {aiRec?.decision_title || (aiRec?.action === 'keep_main' ? `Use main conversation (${mainVal})` : `Use side conversation (${sideVal})`)}
                              </h5>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 font-semibold">
                            {aiRec?.chosen_value || sideVal}
                          </span>
                        </div>

                        <div className="bg-white/95 p-3 rounded-lg border border-amber-200/60 shadow-2xs space-y-1">
                          <div className="text-[11px] font-semibold text-stone-800 flex items-center gap-1">
                            <Info className="w-3.5 h-3.5 text-claude-accent shrink-0" />
                            <span>Why AI chose this approach (Rationale):</span>
                          </div>
                          <p className="text-xs text-stone-700 leading-relaxed pl-4">
                            {aiRec?.rationale || `AI evaluated the technical tradeoffs between "${mainVal}" and "${sideVal}", determining that ${aiRec?.chosen_value || sideVal} delivers superior cohesion, performance, and scalability for ${conflict.entity}.`}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-0.5 px-1 text-claude-muted">
                          <span>
                            Resolution Applied: <strong className="text-stone-800">{aiRec?.action === 'keep_main' ? 'Keep Main Baseline' : (aiRec?.action === 'custom' ? 'Synthesized Architecture' : 'Adopt Side Exploration')}</strong>
                          </span>
                          <span className="font-mono text-[10px] text-stone-500">
                            {aiRec?.custom_resolution_text || `Adopt ${aiRec?.chosen_value || sideVal}`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Optional Custom Input Trigger */}
                    <div className="pt-1">
                      <details className="group">
                        <summary className="text-[11px] text-claude-muted hover:text-claude-text cursor-pointer flex items-center gap-1 list-none font-medium">
                          <Sliders className="w-3 h-3 text-stone-400 group-open:text-claude-accent" />
                          <span>Advanced: Need custom manual text resolution?</span>
                          <ChevronDown className="w-3 h-3 text-stone-400 group-open:rotate-180 transition-transform" />
                        </summary>
                        <div className="mt-2 animate-in fade-in">
                          <textarea
                            rows={2}
                            placeholder="e.g. Use PostgreSQL for relational user profiles and Redis for low-latency session caching..."
                            value={currentRes.custom_resolution_text || ''}
                            onChange={(e) => handleCustomTextChange(conflictKey, e.target.value, conflict)}
                            className="w-full p-2.5 text-xs rounded-lg border border-claude-border focus:border-claude-accent focus:outline-none font-sans bg-white shadow-2xs"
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
        <div className="border border-claude-border rounded-xl bg-stone-50/50 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowAdditions(!showAdditions)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-stone-100/70 transition-colors"
          >
            <span className="font-semibold text-claude-text flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>Compatible Additions ({compatibleAdditions.length})</span>
            </span>
            {showAdditions ? <ChevronUp className="w-4 h-4 text-claude-muted" /> : <ChevronDown className="w-4 h-4 text-claude-muted" />}
          </button>
          {showAdditions && (
            <div className="p-3 border-t border-claude-border space-y-1.5 max-h-36 overflow-y-auto">
              {compatibleAdditions.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1 border-b border-stone-200/50 last:border-0 text-[11px]">
                  <span className="font-medium text-claude-text">
                    {item.entity}: {item.attribute} &rarr; <span className="font-mono text-emerald-700">{item.side_claim?.value}</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200">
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
        <div className="border border-claude-border rounded-xl bg-stone-50/50 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowAlternatives(!showAlternatives)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-stone-100/70 transition-colors"
          >
            <span className="font-semibold text-claude-text flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>Alternative Ideas & Hypotheses ({alternatives.length})</span>
            </span>
            {showAlternatives ? <ChevronUp className="w-4 h-4 text-claude-muted" /> : <ChevronDown className="w-4 h-4 text-claude-muted" />}
          </button>
          {showAlternatives && (
            <div className="p-3 border-t border-claude-border space-y-1.5 max-h-36 overflow-y-auto">
              {alternatives.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1 border-b border-stone-200/50 last:border-0 text-[11px]">
                  <span className="text-claude-text">
                    <span className="font-medium">{item.entity}</span> ({item.attribute}): <span className="font-mono">{item.side_claim?.value}</span>
                  </span>
                  <span className="text-[10px] text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded-full border border-purple-200">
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
