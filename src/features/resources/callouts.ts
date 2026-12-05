/** Callout kinds and their default titles, used by the RoboxResources remark plugin. */
export const CALLOUT_LABELS = {
    tip: 'Tip',
    warning: 'Watch out',
    try: 'Try it',
} as const

export type CalloutKind = keyof typeof CALLOUT_LABELS
