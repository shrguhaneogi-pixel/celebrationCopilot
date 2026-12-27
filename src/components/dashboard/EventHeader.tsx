'use client';

import React, { useState } from 'react';
import { AlertCircle, Edit2, Check, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';
import { EventPlan } from '@/domain/event-plan.schema';
import { PlanMutation } from '@/domain/proposal.schema';
import { GuestsIcon, ScheduleIcon, VenueIcon } from '@/components/icons';
import { useEventPlan } from '@/context/EventPlanContext';

interface EventHeaderProps {
  plan?: EventPlan;
}

function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Date TBD';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthName = months[parseInt(month, 10) - 1] || month;
    return `${parseInt(day, 10)} ${monthName} ${year}`;
  }
  return dateStr;
}

interface EditFields {
  eventDate: string;
  guestCount: string;
  totalCap: string;
  location: string;
}

const EDIT_FIELD_KEYS: (keyof EditFields)[] = ['eventDate', 'guestCount', 'totalCap', 'location'];

const EDIT_FIELD_LABELS: Record<keyof EditFields, string> = {
  eventDate: 'event date',
  guestCount: 'guest count',
  totalCap: 'target budget',
  location: 'location',
};

function editFieldsFromPlan(plan: EventPlan): EditFields {
  return {
    eventDate: plan.eventDate || '',
    guestCount: String(plan.guestCount),
    totalCap: String(plan.totalCap),
    location: plan.location || '',
  };
}

export function EventHeader({ plan: propPlan }: EventHeaderProps) {
  // Try to use canonical context if inside EventPlanProvider
  let contextPlan: EventPlan | undefined;
  let contextMetrics: ReturnType<typeof useEventPlan>['derivedMetrics'] | undefined;
  let dispatchMutation: ReturnType<typeof useEventPlan>['dispatchMutation'] | undefined;
  let dispatchMutations: ReturnType<typeof useEventPlan>['dispatchMutations'] | undefined;

  try {
    const context = useEventPlan();
    contextPlan = context.plan;
    contextMetrics = context.derivedMetrics;
    dispatchMutation = context.dispatchMutation;
    dispatchMutations = context.dispatchMutations;
  } catch {
    // Graceful fallback if rendered outside provider
  }

  const activePlan = contextPlan || propPlan;

  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<EditFields>(() =>
    activePlan ? editFieldsFromPlan(activePlan) : { eventDate: '', guestCount: '', totalCap: '', location: '' }
  );
  // Plan values the draft was started from; used to detect changes made elsewhere while editing.
  const [editBase, setEditBase] = useState<EditFields | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const latest = activePlan ? editFieldsFromPlan(activePlan) : null;

  // Untouched fields, and fields already matching the new value, follow plan changes made while editing.
  if (isEditing && editBase && latest) {
    const refreshable = EDIT_FIELD_KEYS.filter(
      (key) => latest[key] !== editBase[key] && (draft[key] === editBase[key] || draft[key] === latest[key])
    );
    if (refreshable.length > 0) {
      const nextBase = { ...editBase };
      const nextDraft = { ...draft };
      for (const key of refreshable) {
        nextBase[key] = latest[key];
        nextDraft[key] = latest[key];
      }
      setEditBase(nextBase);
      setDraft(nextDraft);
    }
  }

  // Fields the user edited that were also changed elsewhere; saving must not silently overwrite them.
  const conflicts =
    isEditing && editBase && latest ? EDIT_FIELD_KEYS.filter((key) => latest[key] !== editBase[key]) : [];

  if (!activePlan) return null;

  // Compute metrics deterministically if not using context
  const projectedTotal = contextMetrics
    ? contextMetrics.projectedTotal
    : activePlan.items.reduce((sum, item) => sum + item.estimatedCost, 0);

  const remainingBudget = contextMetrics
    ? contextMetrics.remainingBudget
    : activePlan.totalCap - projectedTotal;

  const allocationPercent = contextMetrics
    ? contextMetrics.allocationPercent
    : Math.min(100, Math.round((projectedTotal / activePlan.totalCap) * 100));

  const isOverBudget = contextMetrics ? contextMetrics.isOverBudget : remainingBudget < 0;

  const displayLocation = activePlan.location || 'Location TBD';

  const handleStartEdit = () => {
    const fields = editFieldsFromPlan(activePlan);
    setDraft(fields);
    setEditBase(fields);
    setEditError(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditBase(null);
    setEditError(null);
  };

  const updateDraft = (key: keyof EditFields, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const resolveConflicts = (keepMine: boolean) => {
    if (!editBase || !latest) return;
    const nextBase = { ...editBase };
    const nextDraft = { ...draft };
    for (const key of conflicts) {
      nextBase[key] = latest[key];
      if (!keepMine) nextDraft[key] = latest[key];
    }
    setEditBase(nextBase);
    setDraft(nextDraft);
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchMutations && !dispatchMutation) {
      setIsEditing(false);
      return;
    }
    if (conflicts.length > 0 || !editBase) return;

    const guestsNum = parseInt(draft.guestCount, 10);
    const capNum = parseInt(draft.totalCap, 10);

    if (isNaN(guestsNum) || guestsNum < 0) {
      setEditError('Guest count must be a non-negative integer.');
      return;
    }

    if (isNaN(capNum) || capNum < 0) {
      setEditError('Target budget ceiling must be a non-negative integer.');
      return;
    }

    const isDirty = (key: keyof EditFields) => draft[key] !== editBase[key];
    const details: PlanMutation = {
      type: 'SET_DETAILS',
      ...(isDirty('eventDate') && { eventDate: draft.eventDate.trim() ? draft.eventDate.trim() : null }),
      ...(isDirty('location') && { location: draft.location.trim() }),
    };
    const hasDetails = isDirty('eventDate') || isDirty('location');

    const mutations: PlanMutation[] = [];
    if (hasDetails) mutations.push(details);
    if (isDirty('guestCount')) mutations.push({ type: 'UPDATE_GUEST_COUNT', guestCount: guestsNum });
    if (isDirty('totalCap')) mutations.push({ type: 'UPDATE_TARGET_BUDGET', totalCap: capNum });

    if (mutations.length > 0) {
      if (dispatchMutations) {
        const res = dispatchMutations(mutations);
        if (!res.success) {
          setEditError(res.error || 'Failed to update event details.');
          return;
        }
      } else if (dispatchMutation && hasDetails) {
        const res = dispatchMutation(details);
        if (!res.success) {
          setEditError(res.error || 'Failed to update event details.');
          return;
        }
      }
    }

    setIsEditing(false);
    setEditBase(null);
    setEditError(null);
  };

  return (
    <Card className="p-6 md:p-8">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl md:text-3xl font-medium text-foreground">
              {activePlan.title}
            </h1>
            <Badge variant="default" className="text-xs font-medium">
              {activePlan.eventType}
            </Badge>

            {(dispatchMutations || dispatchMutation) && !isEditing && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleStartEdit}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center gap-1"
                title="Edit event details manually"
                aria-label="Edit event details manually"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </Button>
            )}
          </div>

          {!isEditing ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <VenueIcon size={16} />
                {displayLocation}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ScheduleIcon size={16} />
                {formatDisplayDate(activePlan.eventDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GuestsIcon size={16} />
                {activePlan.guestCount} Guests
              </span>
            </div>
          ) : (
            <form onSubmit={handleSaveEdit} className="mt-3 p-3 bg-muted/40 rounded-lg border border-border space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label htmlFor="edit-event-date" className="font-semibold block mb-1">
                    Event Date (YYYY-MM-DD)
                  </label>
                  <Input
                    id="edit-event-date"
                    aria-label="Event Date"
                    type="date"
                    value={draft.eventDate}
                    onChange={(e) => updateDraft('eventDate', e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>
                <div>
                  <label htmlFor="edit-guests" className="font-semibold block mb-1">
                    Guest Count
                  </label>
                  <Input
                    id="edit-guests"
                    aria-label="Guest Count"
                    type="number"
                    min="0"
                    max="100000"
                    value={draft.guestCount}
                    onChange={(e) => updateDraft('guestCount', e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>
                <div>
                  <label htmlFor="edit-cap" className="font-semibold block mb-1">
                    Target Budget ({activePlan.currency})
                  </label>
                  <Input
                    id="edit-cap"
                    aria-label={`Target Budget (${activePlan.currency})`}
                    type="number"
                    min="0"
                    value={draft.totalCap}
                    onChange={(e) => updateDraft('totalCap', e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>
                <div>
                  <label htmlFor="edit-location" className="font-semibold block mb-1">
                    Location / Venue
                  </label>
                  <Input
                    id="edit-location"
                    aria-label="Location / Venue"
                    type="text"
                    value={draft.location}
                    onChange={(e) => updateDraft('location', e.target.value)}
                    placeholder="e.g. City, Venue or TBD"
                    className="h-8 text-xs bg-background"
                  />
                </div>
              </div>

              {conflicts.length > 0 && (
                <div role="alert" className="text-xs rounded-md border border-border bg-background p-2.5 space-y-2">
                  <p className="flex items-center gap-1 font-medium text-foreground">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      The {conflicts.map((key) => EDIT_FIELD_LABELS[key]).join(', ')} changed while you were editing.
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => resolveConflicts(false)}
                      className="h-7 text-xs px-3 cursor-pointer"
                    >
                      Use latest values
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => resolveConflicts(true)}
                      className="h-7 text-xs px-3 cursor-pointer"
                    >
                      Keep my edits
                    </Button>
                  </div>
                </div>
              )}

              {editError && (
                <div role="alert" className="text-xs text-destructive font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={conflicts.length > 0}
                  className="h-7 text-xs px-3 cursor-pointer inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  Save Changes
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  className="h-7 text-xs px-3 cursor-pointer inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="flex md:flex-col items-baseline md:items-end justify-between md:justify-center border-t md:border-t-0 border-border pt-3 md:pt-0">
          <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
            Target Budget Ceiling
          </span>
          <span className="text-2xl md:text-3xl font-black tracking-tight text-foreground">
            {formatCurrency(activePlan.totalCap, activePlan.currency)}
          </span>
        </div>
      </div>

      {/* Budget Allocation Progress */}
      <div className="pt-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between text-xs">
          <span className="text-muted-foreground">
            Allocated Planning Budget:{' '}
            <strong className="text-foreground font-semibold">
              {formatCurrency(projectedTotal, activePlan.currency)} ({allocationPercent}%)
            </strong>
          </span>
          {isOverBudget ? (
            <span className="text-destructive font-semibold inline-flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              Budget Exceeded by {formatCurrency(Math.abs(remainingBudget), activePlan.currency)}
            </span>
          ) : (
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Remaining Buffer: {formatCurrency(remainingBudget, activePlan.currency)}
            </span>
          )}
        </div>

        <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden border border-border/50">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverBudget ? 'bg-destructive' : 'bg-primary'
            }`}
            style={{ width: `${Math.min(100, allocationPercent)}%` }}
          />
        </div>
      </div>
    </Card>
  );
}
