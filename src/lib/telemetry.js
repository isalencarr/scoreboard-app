/**
 * Relato de erro para o Sentry, atrás de uma fachada fina.
 *
 * O SDK do Sentry pesa 145 kB comprimido, mais que o app inteiro, então ele
 * entra num chunk à parte e só é baixado quando o primeiro erro aparece.
 * Até lá quem vigia são dois ouvintes de evento daqui, que custam quase
 * nada: a sessão que não quebra não paga o download. Sem
 * `VITE_SENTRY_DSN` tudo aqui vira no-op e só resta o console.
 */

const DSN = import.meta.env.VITE_SENTRY_DSN

/** Teto da fila de erros que chegam antes de o SDK carregar. */
const MAX_PENDING = 20

/**
 * Parâmetros de URL que dão acesso ao jogo ou à conta. O token de controle
 * viaja em `?token=` e quem o tiver opera a partida, então ele não pode
 * chegar ao Sentry nem como URL de evento nem como breadcrumb.
 */
const SENSITIVE_PARAMS = ['token', 'code', 'access_token', 'refresh_token']

const REDACTED = '[filtrado]'

/**
 * Troca o valor dos parâmetros sensíveis por um marcador, em qualquer texto
 * que contenha URL (absoluta, relativa ou no meio de uma mensagem).
 *
 * @param {unknown} value
 * @returns {unknown} o mesmo valor, com os parâmetros sensíveis cobertos
 */
export function scrubUrl(value) {
  if (typeof value !== 'string') return value

  let result = value
  for (const param of SENSITIVE_PARAMS) {
    result = result.replace(
      new RegExp(`([?&#]${param}=)[^&#\\s"']+`, 'gi'),
      `$1${REDACTED}`,
    )
  }
  return result
}

/**
 * Passa o scrub em todo campo de um evento do Sentry que pode carregar URL.
 *
 * @param {Record<string, any>} event
 * @returns {Record<string, any>} o mesmo evento, alterado no lugar
 */
export function sanitizeEvent(event) {
  if (!event || typeof event !== 'object') return event

  if (event.request) {
    event.request.url = scrubUrl(event.request.url)
    if (event.request.headers?.Referer) {
      event.request.headers.Referer = scrubUrl(event.request.headers.Referer)
    }
  }

  event.message = scrubUrl(event.message)

  for (const entry of event.exception?.values ?? []) {
    entry.value = scrubUrl(entry.value)
  }

  for (const crumb of event.breadcrumbs ?? []) {
    crumb.message = scrubUrl(crumb.message)
    for (const key of ['url', 'from', 'to']) {
      if (crumb.data && key in crumb.data) {
        crumb.data[key] = scrubUrl(crumb.data[key])
      }
    }
  }

  return event
}

/**
 * Mesmo scrub nos valores que nós mesmos anexamos ao erro.
 *
 * @param {Record<string, unknown>} context
 * @returns {Record<string, unknown>}
 */
function sanitizeContext(context) {
  return Object.fromEntries(
    Object.entries(context).map(([key, value]) => [key, scrubUrl(value)]),
  )
}

/** @type {typeof import('@sentry/browser') | null} */
let sentry = null
/** @type {Promise<unknown> | null} */
let loading = null
/** @type {{ error: unknown, context: Record<string, unknown> }[]} */
const pending = []
/** @type {string | null} */
let pendingUser = null

function drainPending() {
  if (!sentry) return

  if (pendingUser) sentry.setUser({ id: pendingUser })

  for (const item of pending.splice(0, pending.length)) {
    send(item.error, item.context)
  }
}

function send(error, context) {
  sentry.captureException(error, {
    tags: { action: context.action },
    extra: sanitizeContext(context),
  })
}

/**
 * Erro não tratado e promessa rejeitada antes de o SDK existir. Os ouvintes
 * saem de cena assim que ele carrega, para o mesmo erro não virar dois
 * eventos.
 */
function onWindowError(event) {
  // Falha ao carregar imagem ou script também dispara `error`, e nesses
  // casos não há exceção nenhuma para relatar.
  if (!event.error) return
  reportError(event.error, { action: 'uncaught' })
}

function onUnhandledRejection(event) {
  reportError(event.reason, { action: 'unhandled_rejection' })
}

function setGlobalHandlers(active) {
  if (typeof window === 'undefined') return

  const apply = active
    ? window.addEventListener.bind(window)
    : window.removeEventListener.bind(window)

  apply('error', onWindowError)
  apply('unhandledrejection', onUnhandledRejection)
}

function load() {
  if (loading) return loading

  loading = import('@sentry/browser')
    .then((module) => {
      module.init({
        dsn: DSN,
        environment: import.meta.env.MODE,
        release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
        // Nada de e-mail, IP ou corpo de requisição: o que identifica uma
        // sessão aqui é o id da conta, anexado em setTelemetryUser.
        sendDefaultPii: false,
        beforeSend: sanitizeEvent,
        beforeSendTransaction: sanitizeEvent,
      })
      sentry = module
      setGlobalHandlers(false)
      drainPending()
      return module
    })
    .catch((loadError) => {
      // Falhar ao carregar o relato de erro não pode derrubar a partida.
      console.warn('Telemetria indisponível:', loadError)
      return null
    })

  return loading
}

/**
 * Passa a vigiar erros não tratados. Chamada uma vez, no boot; o SDK em si
 * só desce quando houver o que relatar. Sem DSN não faz nada.
 */
export function initTelemetry() {
  if (!DSN) return
  setGlobalHandlers(true)
}

/**
 * Registra um erro. Seguro de chamar a qualquer momento: antes de o SDK
 * carregar os erros ficam numa fila, e sem DSN só vão para o console.
 *
 * @param {unknown} error
 * @param {Record<string, unknown>} [context] ex.: `{ action: 'score_points' }`
 */
export function reportError(error, context = {}) {
  console.error(context.action ? `[${context.action}]` : '[erro]', error)

  if (!DSN) return

  if (sentry) {
    send(error, context)
    return
  }

  if (pending.length < MAX_PENDING) {
    pending.push({ error, context })
  }
  // Um erro antes do idle adianta o carregamento: é sinal de que o relato
  // já vale o download.
  load()
}

/**
 * Passa a identificar os próximos erros pela conta. Só o id, nunca o e-mail.
 *
 * @param {string | null} userId
 */
export function setTelemetryUser(userId) {
  if (!DSN) return

  pendingUser = userId
  if (sentry) {
    sentry.setUser(userId ? { id: userId } : null)
  }
}
