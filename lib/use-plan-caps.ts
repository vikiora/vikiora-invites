'use client';
import { useMemo } from 'react';
import type { PlanId } from './types';
import { getGuestCapState, planConfig, type GuestCapState, type Plan } from './plans';

/**
 * Shared client hook exposing active plan caps (maxGuests, autoApiQuota, maxPhotos, allowVideo)
 * so both the editor and the upcoming guest manager module enforce the exact same limits.
 */
export function usePlanCaps(planId: PlanId): GuestCapState & { plan: Plan } {
  return useMemo(() => {
    const plan = planConfig[planId] ?? planConfig.free;
    return {
      ...getGuestCapState(plan.id),
      plan,
    };
  }, [planId]);
}
