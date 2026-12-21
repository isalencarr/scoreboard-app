import { useId } from 'react'
import {
  contrastRatio,
  normalizeHex,
  readableTextColor,
} from '../../lib/contrast'
import '../../styles/ui.css'

/** Cores comuns de uniforme, para escolher em um clique. */
const PRESETS = [
  '#dc2626', // vermelho
  '#ea580c', // laranja
  '#facc15', // amarelo
  '#16a34a', // verde
  '#0891b2', // ciano
  '#2563eb', // azul
  '#7c3aed', // roxo
  '#db2777', // rosa
  '#fafafa', // branco
  '#18181b', // preto
]

/**
 * Seletor de cor de time: paleta, seletor nativo e campo hex.
 *
 * A amostra usa o texto na cor que o placar vai usar de verdade, e mostra o
 * contraste: cor de uniforme bonita e ilegível no telão é o erro que isso
 * existe para evitar.
 *
 * @param {{
 *   label: string
 *   value: string
 *   onChange: (hex: string) => void
 *   previewText?: string
 *   disabled?: boolean
 * }} props
 */
export default function ColorPicker({
  label,
  value,
  onChange,
  previewText = 'Prévia',
  disabled = false,
}) {
  const inputId = useId()
  const normalized = normalizeHex(value) ?? '#000000'
  const textColor = readableTextColor(normalized)
  const ratio = contrastRatio(textColor, normalized)

  function handleHexInput(raw) {
    // Deixa o usuário digitar livremente; só propaga quando virar hex válido.
    const normalizedInput = normalizeHex(raw)
    if (normalizedInput) onChange(normalizedInput)
  }

  return (
    <div className="ui-field">
      <label htmlFor={inputId}>{label}</label>

      <div className="flex items-center gap-2">
        <input
          id={inputId}
          type="color"
          value={normalized}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          disabled={disabled}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`${label} — seletor de cor`}
        />
        <input
          className="ui-input w-28 font-mono uppercase"
          value={normalized}
          onChange={(e) => handleHexInput(e.target.value)}
          disabled={disabled}
          spellCheck={false}
          aria-label={`${label} — código hex`}
        />
        <div
          className="flex h-11 flex-1 items-center justify-center rounded-lg px-3 text-[15px] font-semibold"
          style={{ backgroundColor: normalized, color: textColor }}
        >
          {previewText}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2">
        {/* Contorno fino sempre: sem ele o preto some no fundo escuro. */}
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            disabled={disabled}
            aria-label={`Usar ${preset}`}
            aria-pressed={normalized === preset}
            className="h-7 w-7 rounded-full transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              backgroundColor: preset,
              boxShadow: 'inset 0 0 0 1px var(--ui-separator)',
              outline:
                normalized === preset ? '2.5px solid var(--ui-tint)' : 'none',
              outlineOffset: 2,
            }}
          />
        ))}
        <span className="ui-footnote ml-auto">
          texto {textColor === '#ffffff' ? 'branco' : 'preto'} ·{' '}
          {ratio.toFixed(1)}:1
        </span>
      </div>
    </div>
  )
}
