import React, { useState, useEffect } from 'react';
import {
  X,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Pin,
  Clock,
  Sparkles,
  Zap,
  Cpu,
  Info,
  Check,
  FileText,
  PinOff,
  BarChart3,
  RefreshCw,
  TrendingUp
} from 'lucide-react';
import { useChatStore } from '../../stores/chatStore';
import { contextService } from '../../services/contextService';
import { Button } from '../common/Button';

export const ContextInspectionModal = ({
  isOpen,
  onClose,
  message,
  contextState = 'green',
  contextReason,
  manifestData,
  activeSummary,
  isRestored = false,
  restorationId = null,
  onRestoreContext,
  onUnrestoreContext,
  isLoading = false,
}) => {
  const [restoreReason, setRestoreReason] = useState('');
  const [activeTab, setActiveTab] = useState('tokens'); // Default to 'tokens' as requested
  const [tokenConsumption, setTokenConsumption] = useState(manifestData?.token_consumption || null);
  const [isRefreshingTokens, setIsRefreshingTokens] = useState(false);

  const { availableModels, selectedModelId } = useChatStore();
  const currentActiveModel =
    (availableModels || []).find((m) => m.id === selectedModelId || m.model === selectedModelId) ||
    availableModels?.[0];

  const rawModelName = manifestData?.model || currentActiveModel?.model || currentActiveModel?.id || 'gemini-3.1-flash-lite';
  const matchedModelMeta = (availableModels || []).find(
    (m) => m.id === rawModelName || m.model === rawModelName
  );
  const rawProvider = (
    manifestData?.provider ||
    matchedModelMeta?.provider ||
    currentActiveModel?.provider ||
    (/gemini|gemma/i.test(rawModelName) ? 'gemini' : 'groq')
  ).toLowerCase();
  const isGemini = rawProvider === 'gemini' || /gemini|gemma/i.test(rawModelName);
  const displayModelName =
    matchedModelMeta?.name ||
    (rawModelName.includes('120b') ? 'Groq (120B)' : rawModelName);

  // Load and refresh token consumption whenever modal opens
  const fetchTokenConsumption = async () => {
    setIsRefreshingTokens(true);
    try {
      const data = await contextService.getTokenConsumption();
      if (data) {
        setTokenConsumption(data);
      }
    } catch (err) {
      console.debug('Failed to fetch token consumption:', err);
    } finally {
      setIsRefreshingTokens(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      if (manifestData?.token_consumption) {
        setTokenConsumption(manifestData.token_consumption);
      }
      fetchTokenConsumption();
    }
  }, [isOpen, manifestData]);

  if (!isOpen) return null;

  const STATE_CONFIG = {
    green: {
      label: 'Included in Context',
      color: 'bg-claude-accent text-white',
      badge: 'bg-stone-100 dark:bg-[#2B2A27] text-stone-800 dark:text-[#F0EFEA] border-stone-200 dark:border-[#383733]',
      icon: ShieldCheck,
      desc: 'This message was included in full in the active LLM context window for the latest completed request.',
    },
    blue: {
      label: 'Summarized Context',
      color: 'bg-blue-600 text-white',
      badge: 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
      icon: FileText,
      desc: 'This historical message is compressed and represented inside an authoritative conversation summary.',
    },
    red: {
      label: 'Excluded by Budget',
      color: 'bg-amber-600 text-white',
      badge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
      icon: ShieldAlert,
      desc: 'This message was omitted from the latest LLM request to enforce the strict input token budget.',
    },
    purple: {
      label: 'Cross-Branch Memory',
      color: 'bg-purple-600 text-white',
      badge: 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800/60',
      icon: Sparkles,
      desc: 'This context was retrieved semantically or merged from another branch.',
    },
  };

  const stateCfg = STATE_CONFIG[contextState] || STATE_CONFIG.green;
  const StateIcon = stateCfg.icon;

  const handleRestore = async () => {
    if (onRestoreContext && message?.id) {
      await onRestoreContext(message.id, restoreReason);
      setRestoreReason('');
    }
  };

  const handleUnrestore = async () => {
    if (onUnrestoreContext && restorationId) {
      await onUnrestoreContext(restorationId);
    }
  };

  // Safe fallback models dict for token analytics
  const modelsDict = tokenConsumption?.models_dict || {
    'gemini-3.1-flash-lite': {
      id: 'gemini-3.1-flash-lite',
      name: 'Gemini Flash',
      provider: 'gemini',
      badge: 'Gemini',
      today: { input_tokens: 0, output_tokens: 0, total_tokens: 0, request_count: 0 },
      all_time: { input_tokens: 0, output_tokens: 0, total_tokens: 0, request_count: 0 }
    },
    'openai/gpt-oss-120b': {
      id: 'openai/gpt-oss-120b',
      name: 'Groq (120B)',
      provider: 'groq',
      badge: 'Groq LPU',
      today: { input_tokens: 0, output_tokens: 0, total_tokens: 0, request_count: 0 },
      all_time: { input_tokens: 0, output_tokens: 0, total_tokens: 0, request_count: 0 }
    }
  };

  const geminiModelsList = tokenConsumption?.gemini_models ||
    Object.values(modelsDict).filter((m) => m.provider === 'gemini' || /gemini|gemma/i.test(m.id || ''));
  const geminiStats = tokenConsumption?.families?.gemini || modelsDict['gemini-3.1-flash-lite'];
  const groqStats = tokenConsumption?.families?.groq || modelsDict['openai/gpt-oss-120b'];
  const totalTokensToday = tokenConsumption?.summary?.total_tokens_today ??
    ((geminiStats?.today?.total_tokens || 0) + (groqStats?.today?.total_tokens || 0));
  const totalRequestsToday = tokenConsumption?.summary?.total_requests_today ??
    ((geminiStats?.today?.request_count || 0) + (groqStats?.today?.request_count || 0));

  const geminiSharePercent = totalTokensToday > 0
    ? Math.round(((geminiStats?.today?.total_tokens || 0) / totalTokensToday) * 100)
    : (geminiStats?.today?.total_tokens > 0 ? 100 : 50);
  const groqSharePercent = totalTokensToday > 0 ? (100 - geminiSharePercent) : 50;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-xs animate-in fade-in select-none">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#1E1D1B] rounded-2xl shadow-2xl border border-claude-border dark:border-[#383733] flex flex-col max-h-[88vh] overflow-hidden text-claude-text dark:text-[#F0EFEA]">
        {/* Header */}
        <div className="px-7 py-5.5 border-b border-claude-border dark:border-[#33322E] flex items-center justify-between bg-stone-50/80 dark:bg-[#1A1918]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-claude-accent text-white flex items-center justify-center shadow-xs shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-serif font-bold text-base md:text-lg text-claude-text dark:text-[#F0EFEA] tracking-tight">
                  Context Engine Details & Token Consumption
                </h3>
                {isRestored && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-sans font-bold bg-amber-100 dark:bg-[#2E2820] text-amber-800 dark:text-[#E8BD8C] border border-amber-300 dark:border-[#524128] flex items-center gap-1">
                    <Pin className="w-3 h-3 text-amber-600 dark:text-[#D97757]" />
                    <span>Pinned</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-claude-subtext dark:text-[#A8A79E] mt-1 font-sans">
                Real-time daily per-model token consumption and context allocation breakdown
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-claude-muted hover:text-claude-text dark:hover:text-[#F0EFEA] hover:bg-stone-200/50 dark:hover:bg-[#2B2A27] transition-colors cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-claude-border dark:border-[#33322E] px-7 bg-stone-50/50 dark:bg-[#1A1918] text-xs font-sans font-bold gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('tokens')}
            className={`py-3.5 px-4 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'tokens'
                ? 'border-claude-accent text-claude-accent dark:text-[#E0734D]'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-stone-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Tokens Consumed by Model (Today)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manifest')}
            className={`py-3.5 px-4 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'manifest'
                ? 'border-claude-accent text-claude-accent dark:text-[#E0734D]'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-stone-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Request Context Allocation</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('message')}
            className={`py-3.5 px-4 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'message'
                ? 'border-claude-accent text-claude-accent dark:text-[#E0734D]'
                : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-stone-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Message Context</span>
          </button>

          {activeSummary && (
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`py-3.5 px-4 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'summary'
                  ? 'border-claude-accent text-claude-accent dark:text-[#E37E5A]'
                  : 'border-transparent text-claude-subtext dark:text-stone-400 hover:text-claude-text dark:hover:text-stone-200'
              }`}
            >
              <span>Summary v{activeSummary.version}</span>
            </button>
          )}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-7 space-y-6 text-xs font-sans">
          {/* TAB 1: TOKENS CONSUMED BY MODEL (TODAY vs ALL-TIME) */}
          {activeTab === 'tokens' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Daily Banner */}
              <div className="p-5.5 rounded-2xl bg-gradient-to-r from-stone-50 via-amber-50/30 to-stone-50 dark:from-[#202026] dark:via-[#262420] dark:to-[#202026] border border-stone-200 dark:border-[#33333E] flex items-center justify-between flex-wrap gap-3.5 shadow-2xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-bold text-xs uppercase tracking-wider text-claude-accent dark:text-[#E37E5A] flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4" />
                      <span>Today's Total Consumption</span>
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400 font-sans">
                      ({tokenConsumption?.formatted_date || 'Calculated for Today'})
                    </span>
                  </div>
                  <p className="text-2xl font-heading font-extrabold text-stone-900 dark:text-white mt-1 tracking-tight">
                    {totalTokensToday.toLocaleString()} <span className="text-xs font-normal text-stone-500 dark:text-stone-400 font-sans">tokens consumed across {totalRequestsToday} requests</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchTokenConsumption}
                  disabled={isRefreshingTokens}
                  className="px-3.5 py-2 rounded-xl border border-stone-200 dark:border-[#3E3E4A] bg-white dark:bg-[#2A2A32] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#343440] text-xs font-heading font-semibold flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
                  title="Refresh latest token statistics"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingTokens ? 'animate-spin text-claude-accent' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Ratio Comparison Bar */}
              {totalTokensToday > 0 && (
                <div className="space-y-2 py-1">
                  <div className="flex items-center justify-between text-xs font-heading font-semibold text-stone-600 dark:text-stone-300 px-1">
                    <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                      Google Gemini &amp; Gemma ({geminiSharePercent}%)
                    </span>
                    <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      Groq 120B ({groqSharePercent}%)
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-stone-100 dark:bg-[#2A2A32] overflow-hidden flex shadow-inner">
                    <div
                      style={{ width: `${geminiSharePercent}%` }}
                      className="bg-blue-500 transition-all duration-500"
                      title={`Gemini: ${geminiStats?.today?.total_tokens?.toLocaleString()} tokens`}
                    />
                    <div
                      style={{ width: `${groqSharePercent}%` }}
                      className="bg-amber-500 transition-all duration-500"
                      title={`Groq: ${groqStats?.today?.total_tokens?.toLocaleString()} tokens`}
                    />
                  </div>
                </div>
              )}

              {/* Two Model Cards Side-by-Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. Google Gemini Model Card */}
                <div className="p-5 md:p-5.5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-[#181F2C] space-y-4 shadow-2xs">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <h4 className="font-heading font-bold text-sm text-stone-900 dark:text-white tracking-tight">
                          Google Gemini &amp; Gemma Models
                        </h4>
                        <p className="text-[11px] font-mono text-blue-700 dark:text-blue-300">
                          All Free Models ({geminiModelsList.length || 1} available)
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-heading font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 uppercase tracking-wide">
                      Google AI
                    </span>
                  </div>

                  {/* Large Today Metric */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#121620] border border-blue-100 dark:border-blue-950/80 shadow-2xs">
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 uppercase font-heading font-semibold tracking-wider">
                      Today's Consumed Tokens
                    </span>
                    <p className="text-3xl font-heading font-black text-blue-700 dark:text-blue-400 tracking-tight mt-1">
                      {(geminiStats?.today?.total_tokens || 0).toLocaleString()}
                    </p>
                    <div className="mt-2.5 pt-2.5 border-t border-stone-100 dark:border-[#222838] grid grid-cols-3 gap-2 text-xs text-stone-600 dark:text-stone-300">
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Input</span>
                        <span className="font-mono font-bold">{(geminiStats?.today?.input_tokens || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Output</span>
                        <span className="font-mono font-bold">{(geminiStats?.today?.output_tokens || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Requests</span>
                        <span className="font-mono font-bold">{geminiStats?.today?.request_count || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Per-Model Breakdown when multiple Gemini/Gemma models exist */}
                  {geminiModelsList.filter((gm) => (gm.all_time?.total_tokens || 0) > 0 || gm.id === rawModelName).length > 0 && (
                    <div className="space-y-1.5 pt-1 max-h-28 overflow-y-auto pr-1">
                      {geminiModelsList
                        .filter((gm) => (gm.all_time?.total_tokens || 0) > 0 || gm.id === rawModelName)
                        .map((gm) => (
                          <div
                            key={gm.id}
                            className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-white/70 dark:bg-[#121620]/70 border border-blue-100/80 dark:border-blue-950/60"
                          >
                            <span className="font-sans font-semibold text-stone-700 dark:text-stone-200 truncate pr-2">
                              {gm.name || gm.id}
                            </span>
                            <span className="font-mono text-blue-700 dark:text-blue-300 shrink-0">
                              {(gm.today?.total_tokens || 0).toLocaleString()}t today ({gm.today?.request_count || 0} req)
                            </span>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* All Time Gemini Stat */}
                  <div className="flex items-center justify-between text-xs px-1 text-stone-600 dark:text-stone-300">
                    <span className="text-stone-400 font-heading">All-Time Cumulative:</span>
                    <span className="font-mono font-bold text-stone-800 dark:text-white">
                      {(geminiStats?.all_time?.total_tokens || 0).toLocaleString()} tokens ({geminiStats?.all_time?.request_count || 0} reqs)
                    </span>
                  </div>
                </div>

                {/* 2. Groq Model Card */}
                <div className="p-5 md:p-5.5 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-[#241F1A] space-y-4 shadow-2xs">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Zap className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <h4 className="font-heading font-bold text-sm text-stone-900 dark:text-white tracking-tight">
                          Groq (120B)
                        </h4>
                        <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                          openai/gpt-oss-120b
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-heading font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 uppercase tracking-wide">
                      Groq LPU
                    </span>
                  </div>

                  {/* Large Today Metric */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#181410] border border-amber-100 dark:border-amber-950/80 shadow-2xs">
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 uppercase font-heading font-semibold tracking-wider">
                      Today's Consumed Tokens
                    </span>
                    <p className="text-3xl font-heading font-black text-amber-600 dark:text-amber-400 tracking-tight mt-1">
                      {(groqStats?.today?.total_tokens || 0).toLocaleString()}
                    </p>
                    <div className="mt-2.5 pt-2.5 border-t border-stone-100 dark:border-[#2E271F] grid grid-cols-3 gap-2 text-xs text-stone-600 dark:text-stone-300">
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Input</span>
                        <span className="font-mono font-bold">{(groqStats?.today?.input_tokens || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Output</span>
                        <span className="font-mono font-bold">{(groqStats?.today?.output_tokens || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-stone-400 block font-heading">Requests</span>
                        <span className="font-mono font-bold">{groqStats?.today?.request_count || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* All Time Groq Stat */}
                  <div className="flex items-center justify-between text-xs px-1 text-stone-600 dark:text-stone-300">
                    <span className="text-stone-400 font-heading">All-Time Cumulative:</span>
                    <span className="font-mono font-bold text-stone-800 dark:text-white">
                      {(groqStats?.all_time?.total_tokens || 0).toLocaleString()} tokens ({groqStats?.all_time?.request_count || 0} reqs)
                    </span>
                  </div>
                </div>
              </div>

              {/* Informative Footer note */}
              <div className="p-4 rounded-xl bg-stone-50/80 dark:bg-[#202026] border border-stone-200 dark:border-[#2C2C34] text-xs text-stone-500 dark:text-stone-400 leading-relaxed flex items-center gap-3">
                <Info className="w-4.5 h-4.5 text-claude-accent shrink-0" />
                <span>
                  Token consumption is accurately recorded from completed Context Manifest completions and assistant generation tokens. Daily metrics calculate from 00:00 UTC.
                </span>
              </div>
            </div>
          )}

          {/* TAB 2: REQUEST CONTEXT ALLOCATION */}
          {activeTab === 'manifest' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-xl border border-claude-border dark:border-[#2C2C34] bg-stone-50/70 dark:bg-[#1F1F24] shadow-2xs">
                  <span className="text-[10px] text-claude-muted dark:text-stone-400 uppercase font-heading font-semibold tracking-wider">Request Tokens</span>
                  <p className="text-lg font-heading font-extrabold text-claude-text dark:text-white mt-1">
                    {manifestData?.actual_input_tokens || 0} / {manifestData?.input_token_budget || 6000}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-claude-border dark:border-[#2C2C34] bg-stone-50/70 dark:bg-[#1F1F24] shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-claude-muted dark:text-stone-400 uppercase font-heading font-semibold tracking-wider">Engine Model</span>
                    {isGemini ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-heading font-semibold text-blue-700 bg-blue-50 dark:bg-blue-950 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                        <Sparkles className="w-2.5 h-2.5 text-blue-600" />
                        <span>Gemini</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-heading font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                        <Zap className="w-2.5 h-2.5 text-amber-600" />
                        <span>Groq LPU</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-heading font-bold text-claude-text dark:text-white mt-1.5 truncate">
                    {displayModelName}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-claude-border dark:border-[#2C2C34] bg-stone-50/70 dark:bg-[#1F1F24] shadow-2xs">
                  <span className="text-[10px] text-claude-muted dark:text-stone-400 uppercase font-heading font-semibold tracking-wider">Direct Messages</span>
                  <p className="text-lg font-heading font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                    {manifestData?.direct_message_ids?.length || 0} messages
                  </p>
                </div>
              </div>

              {manifestData?.completed_at && (
                <div className="text-xs text-claude-muted dark:text-stone-400 flex items-center gap-1.5 px-1">
                  <Clock className="w-4 h-4" />
                  <span>Request completed: {new Date(manifestData.completed_at).toLocaleString()}</span>
                </div>
              )}

              {/* Items Breakdown */}
              {manifestData?.items && manifestData.items.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-heading font-bold text-claude-text dark:text-stone-200 uppercase tracking-wider px-1">
                    Allocated Items Breakdown
                  </h4>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {manifestData.items.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="p-3 px-3.5 rounded-xl border border-stone-200/80 dark:border-[#2E2E38] bg-stone-50/60 dark:bg-[#1A1A20] flex items-center justify-between text-xs shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`w-2.5 h-2.5 rounded-full ${STATE_CONFIG[item.context_status]?.color || 'bg-stone-400'}`} />
                          <span className="font-semibold text-claude-text dark:text-white capitalize">{item.source_type}</span>
                          <span className="text-claude-muted dark:text-stone-400 truncate max-w-sm">{item.selection_reason}</span>
                        </div>
                        <span className="font-mono text-stone-600 dark:text-stone-300 shrink-0 font-semibold">~{item.token_count}t</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MESSAGE STATUS */}
          {activeTab === 'message' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Message Details */}
              <div className="p-4.5 rounded-2xl bg-stone-50/80 dark:bg-[#1E1E24] border border-claude-border dark:border-[#2C2C34] space-y-3 shadow-2xs">
                <div className="flex items-center justify-between text-xs text-claude-muted dark:text-stone-400 font-heading font-semibold">
                  <span>Role: {message?.role === 'assistant' ? 'AI Assistant' : 'User'}</span>
                  <span>Seq #{message?.sequence_number || 1}</span>
                  {message?.token_count && (
                    <span>~{message.token_count} tokens</span>
                  )}
                </div>
                <p className="text-xs text-claude-text dark:text-stone-200 leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto p-3 bg-white dark:bg-[#16161A] rounded-xl border border-stone-200 dark:border-[#2A2A30]">
                  {message?.content}
                </p>
              </div>

              {/* Engine Reason */}
              <div className="p-4 rounded-xl bg-stone-50/70 dark:bg-[#1E1E24]/70 border border-claude-border dark:border-[#2C2C34] space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 font-heading font-bold text-claude-text dark:text-white text-xs">
                    <StateIcon className="w-4 h-4 text-claude-accent" />
                    <span>Selection Decision</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold border ${stateCfg.badge}`}>
                    {stateCfg.label}
                  </span>
                </div>
                <p className="text-xs text-claude-subtext dark:text-stone-400 leading-relaxed">
                  {contextReason || stateCfg.desc}
                </p>
              </div>

              {/* Context Restoration Box (for Red Excluded messages) */}
              {contextState === 'red' && (
                <div className="p-4.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-heading font-bold text-xs text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                      <Pin className="w-4 h-4 text-rose-600" />
                      <span>Context Restoration Override</span>
                    </span>
                    <span className="text-[10px] text-rose-700 bg-rose-100/80 dark:bg-rose-900/60 px-2 py-0.5 rounded-md font-heading font-semibold">
                      User Pin
                    </span>
                  </div>
                  <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                    This message was excluded due to token budget limits. You can restore and pin it so that future AI requests prioritize it directly.
                  </p>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      placeholder="Optional reason (e.g. Critical database architecture baseline)..."
                      value={restoreReason}
                      onChange={(e) => setRestoreReason(e.target.value)}
                      className="flex-1 p-2 text-xs rounded-xl border border-rose-300 dark:border-rose-800 focus:outline-none focus:border-rose-500 bg-white dark:bg-[#18181C] text-stone-900 dark:text-white"
                    />
                    <Button
                      variant="primary"
                      onClick={handleRestore}
                      isLoading={isLoading}
                      className="text-xs px-3.5 h-8 bg-rose-600 hover:bg-rose-700 text-white shrink-0 font-heading rounded-xl"
                    >
                      <Pin className="w-3.5 h-3.5" />
                      <span>Restore to Context</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* Unpin Button if message is already restored */}
              {isRestored && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 flex items-center justify-between shadow-2xs">
                  <div>
                    <span className="font-heading font-bold text-amber-900 dark:text-amber-300 text-xs">Currently Pinned</span>
                    <p className="text-xs text-amber-800 dark:text-amber-400 mt-0.5">
                      This message has highest priority in future context windows.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={handleUnrestore}
                    isLoading={isLoading}
                    className="text-xs px-3 h-8 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950 font-heading rounded-xl"
                  >
                    <PinOff className="w-3.5 h-3.5 text-amber-700" />
                    <span>Unpin</span>
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ACTIVE SUMMARY */}
          {activeTab === 'summary' && activeSummary && (
            <div className="space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between px-1">
                <span className="font-heading font-bold text-xs text-claude-text dark:text-white">
                  Conversation Summary v{activeSummary.version}
                </span>
                <span className="text-[11px] text-claude-muted dark:text-stone-400">
                  Covers messages {activeSummary.start_sequence_number}–{activeSummary.end_sequence_number} (~{activeSummary.token_count} tokens)
                </span>
              </div>
              <div className="p-4.5 rounded-2xl bg-stone-900 dark:bg-[#121216] text-stone-100 font-mono text-xs leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto border border-stone-800 dark:border-[#2C2C34] shadow-2xs">
                {activeSummary.summary_content}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-7 py-4.5 border-t border-claude-border dark:border-[#2C2C34] bg-stone-50/80 dark:bg-[#1E1E24] flex items-center justify-between">
          <div className="text-xs text-claude-muted dark:text-stone-400 font-heading">
            Active Model: <span className="font-bold text-stone-800 dark:text-stone-200">{displayModelName}</span>
          </div>
          <Button
            variant="secondary"
            onClick={onClose}
            className="text-xs px-4.5 h-8 font-heading font-semibold dark:bg-[#2A2A32] dark:border-[#3A3A46] dark:text-stone-200 rounded-xl"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
