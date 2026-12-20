import type { StudyRun } from '../engine/api.ts'

/** Small status line in a study panel's header: "updating…" or the size it was read from. */
export function StudyStatus({ loading, study }: { loading: boolean; study: StudyRun | null }) {
  return (
    <span className="font-mono text-[0.92em] text-text-dim" aria-live="polite">
      {loading ? (study ? 'updating…' : 'reading…') : study ? `${study.width}×${study.height}` : ''}
    </span>
  )
}
