'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

interface PromptParamProps {
  onPrompt: (prompt: string) => void;
}

/**
 * Hands `?prompt=` to the planner once, then removes it from the URL so a
 * refresh never overwrites a draft. Must render inside <Suspense>.
 */
export function PromptParam({ onPrompt }: PromptParamProps) {
  const searchParams = useSearchParams();
  const prompt = searchParams?.get('prompt')?.trim() ?? '';

  useEffect(() => {
    if (!prompt) return;
    onPrompt(prompt);
    window.history.replaceState(null, '', window.location.pathname);
  }, [prompt, onPrompt]);

  return null;
}
