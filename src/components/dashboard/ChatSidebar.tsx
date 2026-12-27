'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DEMO_PROPOSAL_MESSAGE_ID, MockChatMessage } from '@/lib/mock-data';
import { EventPlan, EventPlanSchema } from '@/domain/event-plan.schema';
import { formatCurrency } from '@/lib/utils';
import { CopilotIcon } from '@/components/icons';
import { useEventPlan } from '@/context/EventPlanContext';
import { normalizeChatMessage, parseStagedProposal, StagedProposal } from '@/lib/chat-messages';
import { Send, Sparkles, PlusCircle, Check, ArrowRight, ShieldAlert, Loader2, RotateCcw } from 'lucide-react';

interface ChatSidebarProps {
  initialMessages?: MockChatMessage[];
  currency?: string;
  currentPlan?: EventPlan;
  onApplyPlan?: (newPlan: EventPlan) => void;
  /** Pre-fills the input without sending. */
  draftPrompt?: string;
}

const CHAT_STORAGE_KEY = 'celebration_copilot_chat_history';
const STAGED_PROPOSAL_STORAGE_KEY = 'celebration_copilot_staged_proposal';

const DEMO_ITEM_ID = 'mock-item-baraat-dhol';

function buildDemoProposalPlan(plan: EventPlan): EventPlan {
  return {
    ...plan,
    items: [
      ...plan.items,
      {
        id: DEMO_ITEM_ID,
        name: 'Baraat Dhol Players & Brass Band',
        category: 'Entertainment',
        estimatedCost: 45000,
        actualCost: 0,
        status: 'projected',
      },
    ],
    milestones: [
      ...plan.milestones,
      {
        id: 'mock-milestone-baraat',
        title: 'Sound check Baraat ensemble',
        offsetDays: -1,
        completed: false,
        category: 'entertainment',
      },
    ],
    version: plan.version + 1,
    updatedAt: new Date().toISOString(),
  };
}

export function ChatSidebar({
  initialMessages = [],
  currency: propCurrency,
  currentPlan: propPlan,
  onApplyPlan: propOnApplyPlan,
  draftPrompt,
}: ChatSidebarProps) {
  let contextPlan: ReturnType<typeof useEventPlan>['plan'] | undefined;
  let contextEventId: string | null | undefined;
  let contextIsSubmitting: boolean = false;
  let contextApplyServerProposal: ReturnType<typeof useEventPlan>['applyServerProposal'] | undefined;
  let setIsSubmitting: ((s: boolean) => void) | undefined;

  try {
    const context = useEventPlan();
    contextPlan = context.plan;
    contextEventId = context.eventId;
    contextIsSubmitting = context.isSubmitting;
    contextApplyServerProposal = context.applyServerProposal;
    setIsSubmitting = context.setIsSubmitting;
  } catch {
    // Fallback if rendered outside context
  }

  const activePlan = contextPlan || propPlan;
  const currency = activePlan ? activePlan.currency : (propCurrency || 'INR');

  const [messages, setMessages] = useState<MockChatMessage[]>(initialMessages);
  const [chatHydrated, setChatHydrated] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [consumedDraft, setConsumedDraft] = useState('');
  if (draftPrompt && draftPrompt !== consumedDraft) {
    setConsumedDraft(draftPrompt);
    setInputVal(draftPrompt);
  }
  const [isLoading, setIsLoading] = useState(false);
  const [staged, setStaged] = useState<StagedProposal | null>(null);
  const [appliedMessageId, setAppliedMessageId] = useState<string | null>(null);
  const [dismissedProposal, setDismissedProposal] = useState(false);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  // Kept so a CAS-conflicted apply can restore its proposal card for re-applying
  const lastAppliedStagedRef = useRef<StagedProposal | null>(null);

  // Load persisted chat after mount. Reading in the initial state instead would
  // render different content than the server HTML and cause a hydration mismatch.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CHAT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed.map(normalizeChatMessage));
        }
      }
    } catch {
      // Fallback to initialMessages if localStorage is unreadable
    }
    // Restored independently: a corrupt chat history must not erase a valid pending proposal
    try {
      setStaged(parseStagedProposal(localStorage.getItem(STAGED_PROPOSAL_STORAGE_KEY)));
    } catch {
      // Storage may be blocked entirely; continue without a pending proposal
    }
    setChatHydrated(true);
  }, []);

  // Sync messages to LocalStorage once the stored value has been loaded
  useEffect(() => {
    if (typeof window !== 'undefined' && chatHydrated) {
      try {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
      } catch {
        // Handle storage quota issues gracefully
      }
    }
  }, [messages, chatHydrated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!chatHydrated) return;
    try {
      if (staged) {
        localStorage.setItem(STAGED_PROPOSAL_STORAGE_KEY, JSON.stringify(staged));
      } else {
        localStorage.removeItem(STAGED_PROPOSAL_STORAGE_KEY);
      }
    } catch {
      // Handle storage quota issues gracefully
    }
  }, [staged, chatHydrated]);

  // Listen to plan resets to synchronize chat history
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleReset = () => {
      setMessages(initialMessages);
      setStaged(null);
      setAppliedMessageId(null);
      try {
        localStorage.removeItem(CHAT_STORAGE_KEY);
      } catch {
        // Ignore
      }
    };
    window.addEventListener('celebration_copilot_reset', handleReset);
    return () => window.removeEventListener('celebration_copilot_reset', handleReset);
  }, [initialMessages]);

  // A conflicted proposal apply is rolled back server-side; restore its card so it stays re-applicable
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleProposalConflict = (event: Event) => {
      const backup = lastAppliedStagedRef.current;
      if (!backup) return;
      let baseVersion = backup.baseVersion;
      if (event instanceof CustomEvent) {
        const detail: unknown = event.detail;
        if (typeof detail === 'object' && detail !== null) {
          const version = (detail as Record<string, unknown>).baseVersion;
          if (typeof version === 'number') baseVersion = version;
        }
      }
      lastAppliedStagedRef.current = null;
      setAppliedMessageId(null);
      setStaged({ ...backup, baseVersion });
      setLiveAnnouncement('Proposal apply was reverted because the plan changed elsewhere.');
    };
    window.addEventListener('celebration_copilot_proposal_conflict', handleProposalConflict);
    return () => window.removeEventListener('celebration_copilot_proposal_conflict', handleProposalConflict);
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    // Scroll the feed itself so the page never jumps.
    const feed = messagesEndRef.current?.parentElement;
    feed?.scrollTo?.({ top: feed.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading]);

  // A staged proposal only belongs to the event it was generated for.
  const stagedFor = (messageId: string): StagedProposal | null =>
    staged && staged.messageId === messageId && staged.eventId === (contextEventId ?? null) ? staged : null;

  const demoProposalApplied = activePlan?.items.some((item) => item.id === DEMO_ITEM_ID) ?? false;
  const canApplyDemo = (messageId: string) => messageId === DEMO_PROPOSAL_MESSAGE_ID && !demoProposalApplied;

  const handleApply = (messageId: string) => {
    const ownStaged = stagedFor(messageId);
    let planToApply: EventPlan | null = ownStaged ? ownStaged.plan : null;
    if (!planToApply && canApplyDemo(messageId) && activePlan) {
      planToApply = buildDemoProposalPlan(activePlan);
    }

    if (!planToApply) return;

    if (contextApplyServerProposal) {
      const res = contextApplyServerProposal(
        planToApply,
        ownStaged ? ownStaged.baseVersion : activePlan ? activePlan.version : 1
      );
      if (res.success) {
        setAppliedMessageId(messageId);
        if (ownStaged) {
          lastAppliedStagedRef.current = ownStaged;
          setStaged(null);
        }
        setLiveAnnouncement('Proposal applied successfully to event plan.');
      } else {
        const errorMsg: MockChatMessage = {
          id: `conflict-${Date.now()}`,
          sender: 'assistant',
          text: res.error || 'Failed to apply proposal due to state conflict.',
          isError: true,
          timestamp: 'Just now',
        };
        setMessages((prev) => [...prev, errorMsg]);
        setLiveAnnouncement(res.error || 'Conflict applying proposal.');
      }
    } else if (propOnApplyPlan) {
      propOnApplyPlan(planToApply);
      setAppliedMessageId(messageId);
      if (ownStaged) setStaged(null);
      setLiveAnnouncement('Proposal applied successfully to event plan.');
    }
  };

  const handleDismiss = () => {
    setDismissedProposal(true);
    setStaged(null);
    setLiveAnnouncement('Proposal dismissed.');
  };

  const executeSend = async (promptText: string) => {
    if (!promptText.trim() || isLoading || contextIsSubmitting || !activePlan) return;

    const baseVersion = activePlan.version;
    setLastPrompt(promptText);

    const userMsg: MockChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: promptText,
      timestamp: 'Just now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputVal('');
    setIsLoading(true);
    if (setIsSubmitting) setIsSubmitting(true);
    setLiveAnnouncement('Generating AI proposal...');

    try {
      const res = await fetch('/api/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          eventId: contextEventId || undefined,
          currentPlan: activePlan,
        }),
      });

      const data = await res.json();

      if (data.success && data.proposal && data.plan) {
        // Client-side validation boundary: never trust server response blindly
        const planValidation = EventPlanSchema.safeParse(data.plan);
        if (!planValidation.success) {
          throw new Error(`Client rejected invalid plan response: ${planValidation.error.message}`);
        }

        let costDelta = 0;
        const mutationsList: string[] = [];

        for (const op of data.proposal.operations) {
          if (op.type === 'ADD_BUDGET_ITEM') {
            costDelta += op.estimatedCost;
            mutationsList.push(`ADD_BUDGET_ITEM: ${op.name} (+${formatCurrency(op.estimatedCost, currency)})`);
          } else if (op.type === 'UPDATE_BUDGET_ITEM') {
            mutationsList.push(`UPDATE_BUDGET_ITEM: ${op.name || op.itemId}`);
          } else if (op.type === 'REMOVE_BUDGET_ITEM') {
            mutationsList.push(`REMOVE_BUDGET_ITEM: Item ${op.itemId}`);
          } else if (op.type === 'UPDATE_GUEST_COUNT') {
            mutationsList.push(`UPDATE_GUEST_COUNT: ${op.guestCount} guests`);
          } else if (op.type === 'UPDATE_TARGET_BUDGET') {
            mutationsList.push(`UPDATE_TARGET_BUDGET: ${formatCurrency(op.totalCap, currency)}`);
          } else if (op.type === 'ADD_MILESTONE') {
            mutationsList.push(`ADD_MILESTONE: ${op.title} (${op.offsetDays}d)`);
          } else if (op.type === 'UPDATE_MILESTONE') {
            mutationsList.push(`UPDATE_MILESTONE: ${op.title || op.milestoneId}`);
          } else if (op.type === 'REMOVE_MILESTONE') {
            mutationsList.push(`REMOVE_MILESTONE: Milestone ${op.milestoneId}`);
          } else if (op.type === 'ADD_VENDOR') {
            mutationsList.push(`ADD_VENDOR: ${op.name} (${op.category})`);
          } else if (op.type === 'UPDATE_VENDOR') {
            mutationsList.push(`UPDATE_VENDOR: Vendor ${op.vendorId}`);
          } else if (op.type === 'REMOVE_VENDOR') {
            mutationsList.push(`REMOVE_VENDOR: Vendor ${op.vendorId}`);
          } else if (op.type === 'SET_DETAILS') {
            mutationsList.push(`SET_DETAILS: ${op.title || op.eventDate || 'Updated details'}`);
          }
        }

        const replyId = `reply-${Date.now()}`;
        setStaged({
          messageId: replyId,
          eventId: contextEventId ?? null,
          plan: planValidation.data,
          baseVersion,
          revision: typeof data.revision === 'number' ? data.revision : null,
        });
        setAppliedMessageId(null);
        setDismissedProposal(false);

        const replyMsg: MockChatMessage = {
          id: replyId,
          sender: 'assistant',
          text: data.proposal.summary,
          timestamp: 'Just now',
          proposalDiff: {
            title: data.proposal.summary,
            costDelta,
            mutations: mutationsList,
          },
        };

        setMessages((prev) => [...prev, replyMsg]);
        setLiveAnnouncement(`Proposal ready for review: ${data.proposal.summary}`);
      } else {
        const errorReply: MockChatMessage = {
          id: `reply-${Date.now()}`,
          sender: 'assistant',
          text: data.error || 'Unable to apply proposal. Your plan was preserved.',
          isError: true,
          timestamp: 'Just now',
        };
        setMessages((prev) => [...prev, errorReply]);
        setLiveAnnouncement(`Error: ${data.error || 'Failed to generate proposal'}`);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Network request failed';
      const errorReply: MockChatMessage = {
        id: `reply-${Date.now()}`,
        sender: 'assistant',
        text: `${errorMsg}. Your plan was preserved.`,
        isError: true,
        timestamp: 'Just now',
      };
      setMessages((prev) => [...prev, errorReply]);
      setLiveAnnouncement(`Error: ${errorMsg}`);
    } finally {
      setIsLoading(false);
      if (setIsSubmitting) setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSend(inputVal);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      executeSend(inputVal);
    }
  };

  const handleChipClick = (prompt: string) => {
    setInputVal(prompt);
  };

  const handleRetryLast = () => {
    if (lastPrompt) {
      executeSend(lastPrompt);
    }
  };

  const isLocked = isLoading || contextIsSubmitting;

  return (
    <Card className="flex flex-col h-[calc(100dvh-13rem)] min-h-[480px] lg:h-[calc(100dvh-8rem)] bg-card">
      {/* Accessible Live Region */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Header */}
      <CardHeader className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CopilotIcon size={22} />
            <CardTitle className="font-display text-lg font-medium">Planning Copilot</CardTitle>
          </div>
        </div>
      </CardHeader>

      {/* Messages Feed */}
      <CardContent className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isErrorMsg = msg.isError === true;

          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                data-error={isErrorMsg ? 'true' : undefined}
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 shadow-xs ${
                  isUser
                    ? 'bg-primary text-primary-foreground rounded-tr-none'
                    : isErrorMsg
                    ? 'bg-destructive/10 border border-destructive/30 text-destructive rounded-tl-none'
                    : 'bg-muted/50 border border-border text-foreground rounded-tl-none'
                }`}
              >
                <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                <span
                  className={`text-[10px] mt-1 block ${
                    isUser
                      ? 'text-primary-foreground/75'
                      : isErrorMsg
                      ? 'text-destructive/80'
                      : 'text-muted-foreground'
                  }`}
                >
                  {msg.timestamp}
                </span>

                {isErrorMsg && lastPrompt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRetryLast}
                    disabled={isLocked}
                    aria-label="Retry message"
                    className="mt-1 h-6 px-2 text-[10px] text-destructive hover:bg-destructive/20 cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    Retry
                  </Button>
                )}
              </div>

              {/* Proposal Diff Card */}
              {msg.proposalDiff && !dismissedProposal && (
                <div className="w-full mt-2 rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-primary flex items-center gap-1 text-[11px]">
                      <Sparkles className="w-3.5 h-3.5" />
                      {msg.proposalDiff.title}
                    </span>
                    {msg.proposalDiff.costDelta !== 0 && (
                      <Badge variant="default" className="text-[10px] font-sans tabular-nums shrink-0">
                        {msg.proposalDiff.costDelta > 0 ? '+' : ''}
                        {formatCurrency(msg.proposalDiff.costDelta, currency)}
                      </Badge>
                    )}
                  </div>

                  {msg.proposalDiff.mutations.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-muted-foreground border-l-2 border-primary/40 pl-2">
                      {msg.proposalDiff.mutations.map((m, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <ArrowRight className="w-3 h-3 text-primary mt-0.5 shrink-0" />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {appliedMessageId === msg.id ? (
                    <div className="p-2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-center flex items-center justify-center gap-1 text-[11px]">
                      <Check className="w-3.5 h-3.5" />
                      Proposal Applied Successfully!
                    </div>
                  ) : !stagedFor(msg.id) && !canApplyDemo(msg.id) ? (
                    <p className="pt-1 border-t border-border/60 text-[11px] text-muted-foreground">
                      This proposal is no longer available. Send the request again for a fresh proposal.
                    </p>
                  ) : (
                    <div className="flex gap-2 pt-1 border-t border-border/60">
                      <Button
                        size="sm"
                        disabled={isLocked}
                        className="flex-1 text-xs h-7 cursor-pointer"
                        onClick={() => handleApply(msg.id)}
                      >
                        Apply to Plan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isLocked}
                        className="text-xs h-7 cursor-pointer"
                        onClick={handleDismiss}
                      >
                        Dismiss
                      </Button>
                    </div>
                  )}

                  <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3 text-muted-foreground shrink-0" />
                    Untrusted proposal: state is untouched until you click Apply.
                  </p>
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground text-xs py-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>AI generating structured proposal...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </CardContent>

      {/* Quick Suggestion Chips */}
      <div className="px-4 py-2 bg-muted/30 border-t border-border flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleChipClick('Increase guests to 200')}
          className="text-[11px] bg-card hover:bg-muted text-foreground border border-border px-2 py-0.5 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
        >
          <PlusCircle className="w-3 h-3 text-primary" />
          200 Guests
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleChipClick('Add live dhol players and DJ for ₹45,000')}
          className="text-[11px] bg-card hover:bg-muted text-foreground border border-border px-2 py-0.5 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
        >
          <PlusCircle className="w-3 h-3 text-primary" />
          Add DJ (₹45,000)
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleChipClick('Increase budget cap to ₹30,00,000')}
          className="text-[11px] bg-card hover:bg-muted text-foreground border border-border px-2 py-0.5 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
        >
          <PlusCircle className="w-3 h-3 text-primary" />
          Expand Budget
        </button>
      </div>

      {/* Input Composer */}
      <CardFooter className="p-3 border-t border-border">
        <form onSubmit={handleFormSubmit} className="w-full space-y-1.5">
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Suggest an event change"
              disabled={isLocked}
              aria-label="Planning Copilot chat input"
              className="text-xs w-full resize-none p-2 rounded-md border border-border bg-background text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary disabled:opacity-50 leading-relaxed min-h-10 max-h-24"
            />
            <Button
              type="submit"
              size="sm"
              variant={isLocked || !inputVal.trim() ? 'outline' : 'sunset'}
              disabled={isLocked || !inputVal.trim()}
              className="h-10 w-10 shrink-0 p-0 cursor-pointer"
              aria-label="Send message"
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </form>
      </CardFooter>
    </Card>
  );
}
