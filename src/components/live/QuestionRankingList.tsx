'use client'

import { motion } from 'framer-motion'
import { formatScore } from '@/lib/scoring'
import type { QuestionRankingEntry } from '@/lib/live-aggregate'

export function QuestionRankingList({
  entries,
  blurred,
}: {
  entries: QuestionRankingEntry[]
  blurred?: boolean
}) {
  return (
    <ol className="flex flex-col gap-1.5">
      {entries.map((entry, i) => (
        <motion.li
          key={entry.id}
          layout
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          className="flex items-center gap-2"
        >
          <span className="w-5 shrink-0 text-right text-[0.7rem] font-bold text-mute">
            {i + 1}
          </span>
          <span className="w-[9.5rem] shrink-0 truncate text-[0.8rem] font-medium text-paper/90">
            {entry.shortLabel}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink-line">
            <motion.div
              layout
              className="h-full rounded-full bg-brand-vivid"
              animate={{ width: `${Math.max(2, (entry.avgScore / 10) * 100)}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <span
            className={`w-9 shrink-0 text-right text-[0.8rem] font-bold tabular-nums text-paper ${blurred ? 'blur-md select-none' : ''}`}
          >
            {formatScore(entry.avgScore)}
          </span>
        </motion.li>
      ))}
    </ol>
  )
}
