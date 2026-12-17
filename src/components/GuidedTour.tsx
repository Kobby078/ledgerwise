import { ArrowRight, Compass, Sparkles, X } from 'lucide-react'

export type TourStep = {
  id: string
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}

export function GuidedTour({
  steps,
  stepIndex,
  onSelectStep,
  onClose,
}: {
  steps: TourStep[]
  stepIndex: number
  onSelectStep: (idx: number) => void
  onClose: () => void
}) {
  const step = steps[stepIndex]
  if (!step) return null
  const isLast = stepIndex === steps.length - 1

  return (
    <section className="tour-banner" role="region" aria-label="Guided demo walkthrough">
      <div className="tour-left">
        <span className="tour-pill">
          <Sparkles size={13} /> GUIDED DEMO · STEP {stepIndex + 1} OF {steps.length}
        </span>
        <h3>{step.title}</h3>
        <p>{step.description}</p>
      </div>

      <div className="tour-right">
        <div className="tour-dots" role="tablist" aria-label="Walkthrough steps">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stepIndex}
              aria-label={`Step ${idx + 1}: ${s.title}`}
              className={`tour-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}`}
              onClick={() => onSelectStep(idx)}
            />
          ))}
        </div>
        <div className="tour-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              step.onAction()
              if (!isLast) onSelectStep(stepIndex + 1)
            }}
          >
            <Compass size={15} /> {step.actionLabel}
          </button>
          {!isLast ? (
            <button
              type="button"
              className="secondary"
              onClick={() => onSelectStep(stepIndex + 1)}
            >
              Next <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="secondary" onClick={onClose}>
              Finish tour
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="Close guided tour"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </section>
  )
}
