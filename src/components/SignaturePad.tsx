import React, { useEffect, useRef, useState } from 'react'
import { Check, Eraser, PenTool, Trash2, Type } from 'lucide-react'
import { type Signature, today } from '../domain'

type SignaturePadProps = {
  value: Signature | null
  defaultSignerName?: string
  onSave: (sig: Signature) => void
  onClear: () => void
  compact?: boolean
}

const CANVAS_W = 520
const CANVAS_H = 148

function renderTypedSignaturePng(text: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W * 2
  canvas.height = CANVAS_H * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.scale(2, 2)
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

  const trimmed = text.trim()
  if (!trimmed) return ''

  let fontSize = 52
  ctx.font = `italic 500 ${fontSize}px "Brush Script MT", "Segoe Script", "Snell Roundhand", Georgia, serif`
  while (ctx.measureText(trimmed).width > CANVAS_W - 44 && fontSize > 22) {
    fontSize -= 2
    ctx.font = `italic 500 ${fontSize}px "Brush Script MT", "Segoe Script", "Snell Roundhand", Georgia, serif`
  }

  ctx.fillStyle = '#12254a'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(trimmed, CANVAS_W / 2, CANVAS_H / 2 + 4)
  return canvas.toDataURL('image/png')
}

export function SignaturePad({
  value,
  defaultSignerName = '',
  onSave,
  onClear,
  compact = false,
}: SignaturePadProps) {
  const [mode, setMode] = useState<'draw' | 'type'>(value?.mode || 'draw')
  const [typedText, setTypedText] = useState(value?.typedText || defaultSignerName)
  const [signerName, setSignerName] = useState(value?.signerName || defaultSignerName)
  const [signerTitle, setSignerTitle] = useState(value?.signerTitle || '')
  const [hasInk, setHasInk] = useState(Boolean(value?.mode === 'draw' && value.dataUrl))
  const [err, setErr] = useState('')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || mode !== 'draw') return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

    if (value?.mode === 'draw' && value.dataUrl) {
      const img = new Image()
      img.onload = () => {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H)
        setHasInk(true)
      }
      img.src = value.dataUrl
    }
  }, [mode, value])

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    canvas.setPointerCapture(e.pointerId)
    drawingRef.current = true
    const pt = getCoords(e)
    lastPointRef.current = pt

    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.strokeStyle = '#12254a'
    ctx.fillStyle = '#12254a'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 1.2, 0, Math.PI * 2)
    ctx.fill()
    setHasInk(true)
    setErr('')
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !lastPointRef.current) return
    const pt = getCoords(e)
    ctx.beginPath()
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
    lastPointRef.current = pt
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    lastPointRef.current = null
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // Ignore if pointer capture already released
    }
  }

  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) {
      ctx.setTransform(2, 0, 0, 2, 0, 0)
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)
    }
    setHasInk(false)
    setErr('')
  }

  const handleSave = () => {
    setErr('')
    let dataUrl = ''
    if (mode === 'draw') {
      if (!hasInk || !canvasRef.current) {
        setErr('Draw your signature on the pad first, or switch to Type mode.')
        return
      }
      dataUrl = canvasRef.current.toDataURL('image/png')
    } else {
      if (!typedText.trim()) {
        setErr('Type a signature name to generate your signature.')
        return
      }
      dataUrl = renderTypedSignaturePng(typedText)
    }

    onSave({
      mode,
      dataUrl,
      typedText: mode === 'type' ? typedText.trim() : undefined,
      signerName: signerName.trim() || (mode === 'type' ? typedText.trim() : defaultSignerName),
      signerTitle: signerTitle.trim() || undefined,
      updatedAt: today(),
    })
  }

  return (
    <div className={`sig-pad ${compact ? 'sig-pad-compact' : ''}`}>
      <div className="sig-tabs" role="tablist" aria-label="Signature input mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'draw'}
          className={mode === 'draw' ? 'sig-tab-active' : ''}
          onClick={() => {
            setMode('draw')
            setErr('')
          }}
        >
          <PenTool size={14} /> Draw
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'type'}
          className={mode === 'type' ? 'sig-tab-active' : ''}
          onClick={() => {
            setMode('type')
            setErr('')
          }}
        >
          <Type size={14} /> Type
        </button>
        {mode === 'draw' && (
          <button
            type="button"
            className="link sig-clear-btn"
            onClick={clearCanvas}
            disabled={!hasInk}
          >
            <Eraser size={14} /> Clear pad
          </button>
        )}
      </div>

      {mode === 'draw' ? (
        <div className="sig-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={CANVAS_W * 2}
            height={CANVAS_H * 2}
            className="sig-canvas"
            aria-label="Signature drawing pad"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
          {!hasInk && <span className="sig-placeholder">Sign here with mouse or touch</span>}
          <div className="sig-baseline" aria-hidden="true" />
        </div>
      ) : (
        <div className="sig-type-box">
          <label>
            Signature text
            <input
              maxLength={80}
              placeholder="e.g. Ama Mensah"
              value={typedText}
              onChange={(e) => {
                setTypedText(e.target.value)
                if (!signerName) setSignerName(e.target.value)
                setErr('')
              }}
            />
          </label>
          <div className="sig-type-preview" aria-label="Typed signature preview">
            <span>{typedText.trim() || 'Your signature preview'}</span>
          </div>
        </div>
      )}

      <div className="two">
        <label>
          Signer name
          <input
            maxLength={100}
            placeholder="e.g. Ama Mensah"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
          />
        </label>
        <label>
          Title / role (optional)
          <input
            maxLength={100}
            placeholder="e.g. Managing Partner"
            value={signerTitle}
            onChange={(e) => setSignerTitle(e.target.value)}
          />
        </label>
      </div>

      {err && (
        <p className="negative" role="alert">
          {err}
        </p>
      )}

      <div className="sig-actions">
        <button type="button" className="primary" onClick={handleSave}>
          <Check size={15} /> Save temp signature
        </button>
        {value && (
          <button type="button" className="danger" onClick={onClear}>
            <Trash2 size={14} /> Remove saved
          </button>
        )}
      </div>

      <small className="sig-note">
        Saved temporarily in browser <code>localStorage</code>. Attached signatures are snapshotted
        on issued documents and included in PDFs.
      </small>
    </div>
  )
}
