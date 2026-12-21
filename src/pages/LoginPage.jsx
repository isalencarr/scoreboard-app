import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import '../styles/ui.css'

const DEFAULT_REDIRECT = '/admin'

export default function LoginPage() {
  const [searchParams] = useSearchParams()
  const {
    session,
    initializing,
    signInWithEmail,
    signInWithPassword,
    verifyEmailCode,
  } = useAuth()
  const { addToast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [mode, setMode] = useState('password')
  const [sent, setSent] = useState(false)
  const [showCodeForm, setShowCodeForm] = useState(false)
  const [loading, setLoading] = useState(false)

  const next = searchParams.get('next') || DEFAULT_REDIRECT

  if (initializing) {
    return (
      <div className="ui-root ui-secondary flex h-dvh items-center justify-center bg-background">
        Carregando...
      </div>
    )
  }

  if (session) {
    return <Navigate to={next} replace />
  }

  async function handleSignInWithPassword(event) {
    event.preventDefault()
    setLoading(true)

    try {
      await signInWithPassword(email, password)
      // A sessão chega via onAuthStateChange e o <Navigate> acima redireciona.
    } catch {
      addToast('E-mail ou senha incorretos.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSendLink(event) {
    event.preventDefault()
    setLoading(true)

    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`
      await signInWithEmail(email, redirectTo)
      setSent(true)
    } catch (err) {
      addToast(`Erro ao enviar o link: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyCode(event) {
    event.preventDefault()
    setLoading(true)

    try {
      await verifyEmailCode(email, code)
      // A sessão chega via onAuthStateChange e o <Navigate> acima redireciona.
    } catch (err) {
      addToast(`Código inválido ou expirado: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const emailField = (
    <Field
      id="email"
      label="E-mail"
      type="email"
      autoComplete="email"
      required
      placeholder="voce@exemplo.com"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
    />
  )

  const backHomeLink = (
    <Link to="/" className="ui-footnote text-center">
      Voltar para o início
    </Link>
  )

  return (
    <div className="ui-root mx-auto flex min-h-dvh max-w-md flex-col justify-center bg-background p-6 text-foreground">
      <div className="mb-8 text-center">
        <h1 className="ui-large-title">Entrar</h1>
        <p className="ui-footnote mt-2">
          {mode === 'password'
            ? 'Use o e-mail e a senha que você recebeu.'
            : 'Informe seu e-mail para receber um link de acesso. Sem senha.'}
        </p>
      </div>

      {mode === 'password' && (
        <form
          onSubmit={handleSignInWithPassword}
          className="flex flex-col gap-5"
        >
          {emailField}

          <Field
            id="password"
            label="Senha"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button
            type="submit"
            prominent
            disabled={!email || !password}
            loading={loading}
          >
            Entrar
          </Button>

          <button
            type="button"
            onClick={() => setMode('link')}
            className="ui-link text-center text-[15px]"
          >
            Prefiro receber um link por e-mail
          </button>

          {backHomeLink}
        </form>
      )}

      {mode === 'link' && !sent && (
        <form onSubmit={handleSendLink} className="flex flex-col gap-5">
          {emailField}

          <Button type="submit" prominent disabled={!email} loading={loading}>
            Enviar link de acesso
          </Button>

          <button
            type="button"
            onClick={() => setMode('password')}
            className="ui-link text-center text-[15px]"
          >
            Entrar com e-mail e senha
          </button>

          {backHomeLink}
        </form>
      )}

      {mode === 'link' && sent && (
        <div className="flex flex-col gap-5">
          <div className="ui-group flex flex-col items-center gap-3 p-6 text-center">
            <MailCheck style={{ color: 'var(--ui-tint)' }} size={32} />
            <p className="ui-headline">Verifique seu e-mail</p>
            <p className="ui-footnote">
              Enviamos um link de acesso para{' '}
              <span style={{ color: 'var(--ui-label)' }}>{email}</span>. Abra o
              link neste mesmo dispositivo.
            </p>
          </div>

          {!showCodeForm && (
            <button
              type="button"
              onClick={() => setShowCodeForm(true)}
              className="ui-link text-center text-[15px]"
            >
              Recebi um código de 6 dígitos
            </button>
          )}

          {showCodeForm && (
            <form onSubmit={handleVerifyCode} className="flex flex-col gap-4">
              <Field
                id="code"
                label="Código do e-mail"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                className="text-center tracking-[0.3em]"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />
              <Button
                type="submit"
                prominent
                disabled={code.length < 6}
                loading={loading}
              >
                Confirmar código
              </Button>
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              setSent(false)
              setShowCodeForm(false)
              setCode('')
            }}
            className="ui-footnote text-center"
          >
            Usar outro e-mail
          </button>
        </div>
      )}
    </div>
  )
}
