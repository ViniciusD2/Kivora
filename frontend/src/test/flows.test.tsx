// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import './mocks'
import { mockFetch } from './mocks'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../components/AuthContext'
import { ToastProvider } from '../components/Toast'
import AuthPage from '../pages/AuthPage'
import PublicEstablishmentPage from '../pages/public/PublicEstablishmentPage'
import BookingWizardPage from '../pages/public/BookingWizardPage'
import BookingConfirmationPage from '../pages/public/BookingConfirmationPage'
import { addDays, fmtDayLong, todayIn } from '../lib/dates'

afterEach(() => { cleanup(); localStorage.clear() })

const EST = {
  slug: 'studio', name: 'Studio Beleza & Estilo', category: 'Salão', description: 'Cabelos e bem-estar', address: 'Rua das Flores, 123',
  timezone: 'America/Belem',
  services: [{ id: 's1', name: 'Corte Masculino', priceCents: 4000, durationMinutes: 30 }, { id: 's2', name: 'Coloração', priceCents: 15000, durationMinutes: 120 }],
  professionals: [{ id: 'p1', name: 'Ana Silva', specialty: 'Cabeleireira', serviceIds: ['s1', 's2'] }, { id: 'p2', name: 'Bruno Santos', serviceIds: ['s2'] }],
}

describe('login', () => {
  it('valida campos antes de chamar a rede', async () => {
    const calls = mockFetch(() => undefined)
    render(<MemoryRouter><ToastProvider><AuthProvider><AuthPage /></AuthProvider></ToastProvider></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Informe um e-mail válido.')).toBeTruthy()
    expect(calls.length).toBe(0)
  })
  it('mostra erro traduzido para credenciais inválidas', async () => {
    mockFetch(() => undefined)
    render(<MemoryRouter><ToastProvider><AuthProvider><AuthPage /></AuthProvider></ToastProvider></MemoryRouter>)
    await userEvent.type(await screen.findByLabelText('E-mail'), 'a@b.com')
    await userEvent.type(screen.getByLabelText('Senha'), 'errada123')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy()
  })
  it('cadastro exige senha de 8+ caracteres e confirmação igual', async () => {
    mockFetch(() => undefined)
    render(<MemoryRouter><ToastProvider><AuthProvider><AuthPage initial="signup" /></AuthProvider></ToastProvider></MemoryRouter>)
    await userEvent.type(await screen.findByLabelText('Nome'), 'Maria')
    await userEvent.type(screen.getByLabelText('E-mail'), 'm@x.com')
    await userEvent.type(screen.getByLabelText('Senha'), '1234')
    await userEvent.type(screen.getByLabelText('Confirmar senha'), '9999')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByText('A senha deve ter ao menos 8 caracteres.')).toBeTruthy()
    expect(screen.getByText('As senhas não coincidem.')).toBeTruthy()
  })
})

describe('página pública', () => {
  it('lista serviços com preço e duração, sem avaliações inventadas', async () => {
    mockFetch((c) => (c.url.includes('/api/public/establishments/studio') ? { json: EST } : undefined))
    render(<MemoryRouter initialEntries={['/agendar/studio']}><Routes><Route path="/agendar/:slug" element={<PublicEstablishmentPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByText('Studio Beleza & Estilo')).toBeTruthy()
    expect(screen.getAllByText(/R\$\s?40,00 • 30 min/).length).toBe(1)
    expect(screen.getAllByRole('button', { name: 'Agendar' }).length).toBe(2)
    expect(screen.queryByText(/avaliações/)).toBeNull()
  })
})

describe('fluxo de agendamento do cliente (API simulada)', () => {
  it('percorre as 6 etapas e envia o pedido correto', async () => {
    const tomorrow = addDays(todayIn('America/Belem'), 1)
    const calls = mockFetch((c) => {
      if (c.method === 'POST' && c.url.endsWith('/appointments'))
        return { status: 201, json: { token: 'tok-1', establishmentName: EST.name, establishmentSlug: 'studio', serviceName: 'Corte Masculino', professionalName: 'Ana Silva', startsAt: `${tomorrow}T11:00:00Z`, endsAt: `${tomorrow}T11:30:00Z`, priceCents: 4000, status: 'pending' } }
      if (c.url.includes('/availability')) return { json: [{ startsAt: `${tomorrow}T08:00:00-03:00`, time: '08:00', professionalIds: ['p1'] }, { startsAt: `${tomorrow}T08:30:00-03:00`, time: '08:30', professionalIds: ['p1'] }] }
      if (c.url.includes('/api/public/appointments/tok-1')) return { json: { token: 'tok-1', establishmentName: EST.name, establishmentSlug: 'studio', serviceName: 'Corte Masculino', professionalName: 'Ana Silva', startsAt: `${tomorrow}T11:00:00Z`, endsAt: `${tomorrow}T11:30:00Z`, priceCents: 4000, status: 'pending' } }
      if (c.url.includes('/api/public/establishments/studio')) return { json: EST }
      return undefined
    })
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/agendar/studio/reservar?servico=s1']}><ToastProvider>
      <Routes><Route path="/agendar/:slug/reservar" element={<BookingWizardPage />} /><Route path="/agendamento/:token" element={<BookingConfirmationPage />} /><Route path="/agendar/:slug" element={<div />} /></Routes></ToastProvider></MemoryRouter>)

    // serviço veio pré-selecionado -> já está na etapa "Profissional"
    expect(await screen.findByText('Escolha o profissional')).toBeTruthy()
    const radios = screen.getAllByRole('radio').map((r) => r.textContent)
    expect(radios.some((t) => t?.includes('Qualquer profissional'))).toBe(true)
    expect(radios.some((t) => t?.includes('Ana Silva'))).toBe(true)
    await user.click(screen.getByRole('radio', { name: /Qualquer profissional/ }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))

    expect(await screen.findByText('Escolha a data')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: fmtDayLong(tomorrow) }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))

    expect(await screen.findByText('Escolha o horário')).toBeTruthy()
    await user.click(await screen.findByRole('button', { name: '08:00' }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))

    await user.type(await screen.findByLabelText('Nome'), 'Maria da Silva')
    await user.click(screen.getByRole('button', { name: 'Próximo' }))   // telefone ainda vazio
    expect(await screen.findByText('Informe um telefone válido com DDD.')).toBeTruthy()
    await user.type(screen.getByLabelText('Telefone (WhatsApp)'), '(91) 99999-0001')
    await user.click(screen.getByRole('button', { name: 'Próximo' }))

    expect(await screen.findByText('Revise e confirme')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirmar agendamento' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const post = calls.find((c) => c.method === 'POST')!
    expect(post.url).toContain('/api/public/establishments/studio/appointments')
    expect(post.body).toEqual({ serviceId: 's1', startsAt: `${tomorrow}T08:00:00-03:00`, customerName: 'Maria da Silva', customerPhone: '(91) 99999-0001' })
    expect(post.body.professionalId).toBeUndefined()      // "qualquer profissional": o backend escolhe

    // tela de sucesso
    expect(await screen.findByText('Agendamento solicitado!')).toBeTruthy()
    const view = within(screen.getByRole('main'))
    expect(view.getByText('Corte Masculino')).toBeTruthy()
    expect(view.getByText(/R\$\s?40,00/)).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('kivora:bookings') ?? '[]')).toEqual(['tok-1'])
  })

  it('conflito (409) devolve o cliente para escolher outro horário', async () => {
    const tomorrow = addDays(todayIn('America/Belem'), 1)
    mockFetch((c) => {
      if (c.method === 'POST') return { status: 409, json: { status: 409, code: 'SLOT_TAKEN', message: 'Esse horário acabou de ser reservado. Escolha outro.' } }
      if (c.url.includes('/availability')) return { json: [{ startsAt: `${tomorrow}T08:00:00-03:00`, time: '08:00', professionalIds: ['p1'] }] }
      if (c.url.includes('/api/public/establishments/studio')) return { json: EST }
      return undefined
    })
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/agendar/studio/reservar?servico=s1']}><ToastProvider><Routes><Route path="/agendar/:slug/reservar" element={<BookingWizardPage />} /></Routes></ToastProvider></MemoryRouter>)
    await user.click(await screen.findByRole('radio', { name: /Ana Silva/ }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(await screen.findByRole('button', { name: fmtDayLong(tomorrow) }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(await screen.findByRole('button', { name: '08:00' }))
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.type(await screen.findByLabelText('Nome'), 'Maria')
    await user.type(screen.getByLabelText('Telefone (WhatsApp)'), '91999990001')
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar agendamento' }))
    expect(await screen.findByText('Esse horário acabou de ser reservado. Escolha outro.')).toBeTruthy()
    expect(await screen.findByText('Escolha o horário')).toBeTruthy()   // voltou para a etapa de horários
  })
})
