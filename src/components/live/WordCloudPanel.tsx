'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  buildWordCloud,
  shouldShowWordCloudFallback,
  WORDCLOUD_PALETTE,
} from '@/lib/wordcloud'

const ROLL_INTERVAL_MS = 4000

function RollingPhrases({ phrases }: { phrases: string[] }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    setIndex(0)
  }, [phrases.length])

  useEffect(() => {
    if (phrases.length <= 1) return
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % phrases.length)
    }, ROLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [phrases.length])

  if (phrases.length === 0) {
    return (
      <p className="text-center text-sm text-mute">
        As respostas abertas vão aparecer aqui conforme chegam.
      </p>
    )
  }

  const phrase = phrases[index % phrases.length]!

  return (
    <div key={index} className="animate-fade-up flex h-full items-center justify-center px-4 text-center">
      <p className="text-[clamp(1rem,1.6vw,1.4rem)] font-medium leading-snug text-paper">
        “{phrase}”
      </p>
    </div>
  )
}

export function WordCloudPanel({ openAnswers }: { openAnswers: string[] }) {
  const fallback = shouldShowWordCloudFallback(openAnswers.length)
  const terms = useMemo(() => (fallback ? [] : buildWordCloud(openAnswers)), [fallback, openAnswers])

  if (fallback) {
    return <RollingPhrases phrases={openAnswers} />
  }

  if (terms.length === 0) {
    return (
      <p className="text-center text-sm text-mute">
        Ainda não há termos suficientes para formar a nuvem.
      </p>
    )
  }

  const maxWeight = Math.max(...terms.map((t) => t.weight))
  const minWeight = Math.min(...terms.map((t) => t.weight))

  function fontSize(weight: number): string {
    if (maxWeight === minWeight) return '1.4rem'
    const ratio = (weight - minWeight) / (maxWeight - minWeight)
    const rem = 0.85 + ratio * (2.4 - 0.85)
    return `${rem.toFixed(2)}rem`
  }

  return (
    <div className="flex h-full flex-wrap content-center items-center justify-center gap-x-3 gap-y-1 overflow-hidden px-2">
      {terms.map((term, i) => (
        <span
          key={term.text}
          style={{
            fontSize: fontSize(term.weight),
            color: WORDCLOUD_PALETTE[i % WORDCLOUD_PALETTE.length],
          }}
          className="font-bold leading-tight"
        >
          {term.text}
        </span>
      ))}
    </div>
  )
}
