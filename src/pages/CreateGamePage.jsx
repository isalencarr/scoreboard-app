import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../hooks/useToast'
import Button from '../components/ui/Button'
import ColorPicker from '../components/ui/ColorPicker'
import Field from '../components/ui/Field'
import { createGame } from '../data/gameActions'
import '../styles/ui.css'

export default function CreateGamePage() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    homeTeamName: 'Casa',
    awayTeamName: 'Visitante',
    homeTeamColor: '#dc2626',
    awayTeamColor: '#18181b',
    periodDuration: 10,
    overtimeDuration: 5,
    totalPeriods: 4,
    bonusFoulLimit: 5,
  })

  /** @param {string} field @param {string | number} value */
  const set = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)

    try {
      const { id, controlToken } = await createGame({
        homeTeamName: form.homeTeamName,
        awayTeamName: form.awayTeamName,
        homeTeamColor: form.homeTeamColor,
        awayTeamColor: form.awayTeamColor,
        periodDurationMinutes: Number(form.periodDuration),
        overtimeDurationMinutes: Number(form.overtimeDuration),
        totalPeriods: Number(form.totalPeriods),
        bonusFoulLimit: Number(form.bonusFoulLimit),
      })

      navigate(`/scoreboard/${id}/control?token=${controlToken}`)
    } catch (err) {
      addToast(`Erro ao criar jogo: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="ui-root flex min-h-dvh flex-col bg-background text-foreground">
      <header className="ui-nav">
        <div className="ui-nav__inner mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="ui-link"
          >
            Cancelar
          </button>
          <span className="ui-headline mx-auto">Novo jogo</span>
          <span className="w-16" aria-hidden="true" />
        </div>
      </header>

      <form
        id="create-game"
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-md flex-1 p-4"
      >
        <p className="ui-footnote mb-2 ml-1">Times</p>
        <div className="ui-group mb-6 flex flex-col gap-5 p-4">
          <Field
            label="Time da casa"
            value={form.homeTeamName}
            onChange={(e) => set('homeTeamName', e.target.value)}
          />
          <ColorPicker
            label="Cor do time da casa"
            value={form.homeTeamColor}
            previewText={form.homeTeamName || 'Casa'}
            onChange={(hex) => set('homeTeamColor', hex)}
          />
          <Field
            label="Time visitante"
            value={form.awayTeamName}
            onChange={(e) => set('awayTeamName', e.target.value)}
          />
          <ColorPicker
            label="Cor do time visitante"
            value={form.awayTeamColor}
            previewText={form.awayTeamName || 'Visitante'}
            onChange={(hex) => set('awayTeamColor', hex)}
          />
        </div>

        <p className="ui-footnote mb-2 ml-1">Regras</p>
        <div className="ui-group mb-6 grid grid-cols-2 gap-4 p-4">
          <Field
            label="Duração do quarto"
            hint="minutos"
            type="number"
            min={1}
            value={form.periodDuration}
            onChange={(e) => set('periodDuration', Number(e.target.value))}
          />
          <Field
            label="Duração do OT"
            hint="minutos"
            type="number"
            min={1}
            value={form.overtimeDuration}
            onChange={(e) => set('overtimeDuration', Number(e.target.value))}
          />
          <Field
            label="Quantidade de períodos"
            type="number"
            min={1}
            max={4}
            value={form.totalPeriods}
            onChange={(e) => set('totalPeriods', Number(e.target.value))}
          />
          <Field
            label="Faltas para bônus"
            hint="FIBA: 5. Zeram a cada quarto e seguem no OT."
            type="number"
            min={1}
            max={20}
            value={form.bonusFoulLimit}
            onChange={(e) => set('bonusFoulLimit', Number(e.target.value))}
          />
        </div>
      </form>

      {/* O botão de criar fica fixo embaixo: o formulário é mais alto que a
          tela do celular, e rolar até o fim para começar o jogo é atrito. */}
      <div className="ui-bar ui-bar--bottom sticky bottom-0">
        <div
          className="mx-auto w-full max-w-md p-4"
          style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        >
          {/* `form` liga o botão ao formulário mesmo estando fora dele, para
              a tecla Enter continuar funcionando dentro dos campos. */}
          <Button
            type="submit"
            form="create-game"
            prominent
            className="w-full"
            loading={loading}
          >
            Criar jogo
          </Button>
        </div>
      </div>
    </div>
  )
}
