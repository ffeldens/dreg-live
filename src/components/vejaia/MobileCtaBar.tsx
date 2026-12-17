'use client'

import { useEffect, useState } from 'react'

/** Barra de CTA fixa na base (so mobile): aparece depois do heroi e some quando o formulario esta na tela. */
export function MobileCtaBar({ targetId = 'teste', label = 'Fazer o teste grátis' }: { targetId?: string; label?: string }) {
  const [pastHero, setPastHero] = useState(false)
  const [formVisible, setFormVisible] = useState(true)

  useEffect(() => {
    const update = () => {
      setPastHero(window.scrollY > 480)
      const r = document.getElementById(targetId)?.getBoundingClientRect()
      setFormVisible(!!r && r.bottom > 0 && r.top < window.innerHeight)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [targetId])

  const show = pastHero && !formVisible
  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-mute/20 bg-ink/95 px-4 pt-2 backdrop-blur transition-transform duration-200 md:hidden ${show ? 'translate-y-0' : 'translate-y-full'}`}
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <a href={`#${targetId}`} tabIndex={show ? 0 : -1} className="btn-primary min-h-[48px] w-full text-base">{label}</a>
    </div>
  )
}
