import type { Schema } from '@/api/types'
import { mainCampus } from '@/constants/campus'

type Draft = Schema<'SaveTaskDraftRequest'>

export function defaultMatchingMode(category: Draft['category']): Draft['matchingMode'] {
  if (!category) return undefined
  return category === 'ERRAND' ? 'DIRECT_ACCEPT' : 'APPLICATION'
}

export function draftFields(source: Draft = {}, reuse = false): Draft {
  return {
    category: source.category ?? undefined,
    matchingMode: source.matchingMode ?? defaultMatchingMode(source.category),
    title: source.title ?? '',
    description: source.description ?? '',
    campus: mainCampus,
    location: source.location ?? '',
    deliveryLocation: source.deliveryLocation ?? '',
    ...(source.locationPin && source.location ? { locationPin: source.locationPin } : {}),
    ...(source.deliveryPin && source.deliveryLocation ? { deliveryPin: source.deliveryPin } : {}),
    deliveryDeadline: reuse ? undefined : source.deliveryDeadline ?? undefined,
    deadline: reuse ? undefined : source.deadline ?? undefined,
    rewardType: source.rewardType ?? undefined,
    rewardAmount: source.rewardAmount ?? undefined,
    rewardDescription: source.rewardDescription ?? '',
    completionStandard: source.completionStandard ?? '',
    requiresProof: source.requiresProof ?? false,
    routeHint: source.routeHint ?? ''
  }
}

export function toDraftRequest(form: Draft): Draft {
  return {
    category: form.category || undefined,
    matchingMode: form.matchingMode || defaultMatchingMode(form.category),
    title: form.title?.trim(),
    description: form.description?.trim(),
    campus: mainCampus,
    location: form.location?.trim(),
    deliveryLocation: form.deliveryLocation?.trim() || undefined,
    ...(form.locationPin && form.location?.trim() ? { locationPin: form.locationPin } : {}),
    ...(form.deliveryPin && form.deliveryLocation?.trim() ? { deliveryPin: form.deliveryPin } : {}),
    deliveryDeadline: form.deliveryDeadline || undefined,
    deadline: form.deadline || undefined,
    rewardType: form.rewardType || undefined,
    rewardAmount: form.rewardType === 'ONLINE' ? form.rewardAmount ?? undefined : undefined,
    rewardDescription: form.rewardDescription?.trim() || undefined,
    completionStandard: form.completionStandard?.trim(),
    requiresProof: form.requiresProof ?? false,
    routeHint: form.routeHint?.trim() || undefined
  }
}

export function toCreateTaskRequest(form: Draft): Schema<'CreateTaskRequest'> | undefined {
  const draft = toDraftRequest(form)
  if (
    !draft.category || !draft.title || !draft.description || !draft.campus || !draft.location ||
    !draft.deadline || !draft.deliveryDeadline || !draft.rewardType || !draft.completionStandard
  ) return
  return {
    ...draft,
    category: draft.category,
    title: draft.title,
    description: draft.description,
    campus: draft.campus,
    location: draft.location,
    deliveryDeadline: draft.deliveryDeadline,
    deadline: draft.deadline,
    rewardType: draft.rewardType,
    completionStandard: draft.completionStandard,
    requiresProof: draft.requiresProof ?? false
  }
}
