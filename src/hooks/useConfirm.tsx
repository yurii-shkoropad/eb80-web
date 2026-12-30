import { useEffect, useRef, useState } from 'react'

export interface Question {
  title: string
  text: string
  action: string // text of the button that agrees
  danger?: boolean
}

/** Asks in a dialog of our own. Put "dialog" on the page, then await ask(...). */
export function useConfirm() {
  const [asked, setAsked] = useState<Question & { answer(yes: boolean): void } | null>(null)
  const element = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (asked) element.current?.showModal() }, [asked])

  const ask = (question: Question) => new Promise<boolean>((resolve) => {
    setAsked({ ...question, answer: (yes) => { setAsked(null); resolve(yes) } })
  })

  const dialog = asked && (
    // Escape and a tap outside mean "Cancel". The content fills the dialog, so only
    // taps outside have the dialog itself as target
    <dialog ref={element} aria-labelledby="question" onCancel={() => asked.answer(false)}
      onClick={(e) => { if (e.target === e.currentTarget) asked.answer(false) }}>
      <div className="dialog-content">
        <h2 id="question">{asked.title}</h2>
        <p>{asked.text}</p>
        <div className="row">
          <button className="btn" onClick={() => asked.answer(false)}>Cancel</button>
          <button className={asked.danger ? 'btn danger-fill' : 'btn primary'} onClick={() => asked.answer(true)}>
            {asked.action}
          </button>
        </div>
      </div>
    </dialog>
  )
  return { ask, dialog }
}
