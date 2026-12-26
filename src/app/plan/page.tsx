'use client';

import React, { Suspense, useCallback, useState } from 'react';
import Link from 'next/link';
import { EventPlanProvider, useEventPlan } from '@/context/EventPlanContext';
import { EventHeader } from '@/components/dashboard/EventHeader';
import { BudgetTracker } from '@/components/dashboard/BudgetTracker';
import { TimelineTracker } from '@/components/dashboard/TimelineTracker';
import { VendorTracker } from '@/components/dashboard/VendorTracker';
import { ChatSidebar } from '@/components/dashboard/ChatSidebar';
import { PromptParam } from '@/components/dashboard/PromptParam';
import { PlanExportModal } from '@/components/dashboard/PlanExportModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, X, RotateCcw, LogIn, LogOut, Download } from 'lucide-react';
import { AppRail, PlanView } from '@/components/dashboard/AppRail';
import { InvitationPreview } from '@/components/dashboard/InvitationPreview';
import { LogoMark } from '@/components/brand/Logo';
import { CopilotIcon } from '@/components/icons';
import { MOCK_CHAT_HISTORY } from '@/lib/mock-data';

function DashboardContent() {
  const { plan, userEmail, signOut, error, clearError, resetPlan } = useEventPlan();
  const [activeView, setActiveView] = useState<PlanView>('timeline');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState('');

  const handleSelectView = useCallback((view: PlanView) => {
    setActiveView(view);
    setMobileChatOpen(false);
  }, []);

  const handlePrompt = useCallback((prompt: string) => {
    setDraftPrompt(prompt);
    setMobileChatOpen(true);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground antialiased flex flex-col print:min-h-0 print:block print:bg-white print:text-black">
      <Suspense fallback={null}>
        <PromptParam onPrompt={handlePrompt} />
      </Suspense>

      <AppRail active={activeView} onSelect={handleSelectView} />

      {/* Top Application Navbar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-sm lg:pl-[76px] print:hidden">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link href="/" aria-label="Celebration Copilot home" className="rounded-md lg:hidden">
            <LogoMark size={28} />
          </Link>
          <span className="hidden font-display text-lg font-semibold lg:inline">Celebration Copilot</span>

          <div className="flex items-center gap-2">
            {userEmail && (
              <span className="text-xs text-muted-foreground hidden md:inline-block px-1">
                {userEmail}
              </span>
            )}

            <Badge variant="outline" className="text-xs font-mono font-medium hidden sm:inline-flex">
              {userEmail ? 'Cloud Synced' : 'Local Mode'} • v{plan.version}
            </Badge>

            <Button
              variant="ghost"
              size="sm"
              onClick={resetPlan}
              className="text-xs h-7 px-2 max-sm:h-10 max-sm:min-w-10 justify-center text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center gap-1"
              title="Reset plan to initial state"
              aria-label="Reset plan to initial state"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden md:inline">Reset</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsExportModalOpen(true)}
              className="text-xs h-7 px-2.5 max-sm:h-10 max-sm:min-w-10 justify-center font-medium cursor-pointer inline-flex items-center gap-1.5"
              title="Export or print event plan"
              aria-label="Export Plan"
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setIsExportModalOpen(true);
                }
              }}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Export Plan</span>
            </Button>

            {userEmail ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-xs h-7 px-2 max-sm:h-10 max-sm:min-w-10 justify-center text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center gap-1"
                title="Sign out of your account"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            ) : (
              <Link
                href="/login"
                role="button"
                className="text-xs h-7 px-2 max-sm:h-10 max-sm:min-w-10 justify-center font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors cursor-pointer inline-flex items-center gap-1"
                title="Sign in to your account"
                aria-label="Sign In"
                onKeyDown={(e) => {
                  if (e.key === ' ') {
                    e.preventDefault();
                    e.currentTarget.click();
                  }
                }}
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}

            {/* Mobile Chat Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileChatOpen(!mobileChatOpen)}
              aria-label={mobileChatOpen ? 'Close Planning AI chat and view plan' : 'Open Planning AI chat'}
              aria-expanded={mobileChatOpen}
              className="lg:hidden h-10 px-3.5 rounded-full border border-border bg-card text-foreground hover:bg-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CopilotIcon size={16} />
              <span>{mobileChatOpen ? 'View Plan' : 'Copilot'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Global Invariant Error Banner */}
      {error && (
        <div role="alert" className="bg-destructive/10 border-b border-destructive/20 text-destructive text-xs py-2 px-4 flex items-center justify-between lg:pl-[calc(76px+1rem)] w-full print:hidden">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="text-destructive hover:opacity-80 p-1 cursor-pointer"
            aria-label="Dismiss error notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Container */}
      <div
        className={`mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-28 sm:px-6 lg:pl-[calc(76px+2.5rem)] lg:pr-10 lg:pt-10 lg:pb-16 ${isExportModalOpen ? 'print:hidden' : ''}`}
      >
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
          <main className={`min-w-0 space-y-8 ${mobileChatOpen ? 'hidden lg:block' : 'block'}`}>
            <div hidden={activeView === 'invitation'}>
              <EventHeader />
            </div>
            {activeView === 'timeline' && <TimelineTracker />}
            {activeView === 'budget' && <BudgetTracker />}
            {activeView === 'vendors' && <VendorTracker />}
            {activeView === 'invitation' && <InvitationPreview />}
          </main>

          <aside className={`lg:sticky lg:top-24 ${mobileChatOpen ? 'block' : 'hidden lg:block'}`}>
            <ChatSidebar initialMessages={MOCK_CHAT_HISTORY} draftPrompt={draftPrompt} />
          </aside>
        </div>
      </div>

      {/* Plan Export & Printable View Modal */}
      <PlanExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
      />
    </div>
  );
}

export default function PlanPage() {
  return (
    <EventPlanProvider>
      <DashboardContent />
    </EventPlanProvider>
  );
}
