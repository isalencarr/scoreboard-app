import { defineConfig } from 'vitest/config'

// Fuso fixo: os testes de agrupamento por dia comparam datas formatadas em
// pt-BR, e sem isto o resultado muda entre a máquina local e o CI.
process.env.TZ = 'America/Sao_Paulo'

export default defineConfig({
  test: {
    // Só módulos puros por enquanto; testar componentes exige jsdom.
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
