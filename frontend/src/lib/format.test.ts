import { describe, expect, it } from 'vitest'
import { brl, centsToInput, duration, formatPhone, parseMoney, slugify } from './format'
import { addDays, addMonths, dayOf, endOfMonth, startOfWeek, timeOf, todayIn, weekdayOf, zonedToIso } from './dates'

describe('dinheiro', () => {
  it('converte texto em centavos', () => {
    expect(parseMoney('40,00')).toBe(4000)
    expect(parseMoney('R$ 1.250,90')).toBe(125090)
    expect(parseMoney('150')).toBe(15000)
    expect(parseMoney('abc')).toBeNaN()
    expect(parseMoney('-5')).toBeNaN()
  })
  it('formata', () => {
    expect(centsToInput(4050)).toBe('40,50')
    expect(brl(4000)).toContain('40,00')
  })
})
describe('formatação', () => {
  it('duração', () => { expect(duration(30)).toBe('30 min'); expect(duration(60)).toBe('1h'); expect(duration(150)).toBe('2h30') })
  it('telefone', () => { expect(formatPhone('91999990001')).toBe('(91) 99999-0001') })
  it('slug', () => { expect(slugify('Studio Beleza & Estilo')).toBe('studio-beleza-estilo'); expect(slugify('Ação Ñandú')).toBe('acao-nandu') })
})
describe('datas no fuso do estabelecimento', () => {
  const tz = 'America/Belem' // UTC-3
  it('aritmética de dias', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(weekdayOf('2026-11-10')).toBe(2)
    expect(startOfWeek('2026-11-10')).toBe('2026-11-09')
    expect(startOfWeek('2026-11-08')).toBe('2026-11-02')
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01')
  })
  it('instante UTC vira dia/hora locais corretos', () => {
    expect(dayOf('2026-11-10T02:30:00Z', tz)).toBe('2026-11-09')
    expect(timeOf('2026-11-10T11:00:00Z', tz)).toBe('08:00')
    expect(todayIn(tz, new Date('2026-11-10T01:00:00Z'))).toBe('2026-11-09')
  })
  it('hora local vira ISO correto', () => {
    expect(zonedToIso('2026-11-10', '08:00', tz)).toBe('2026-11-10T11:00:00.000Z')
    expect(zonedToIso('2026-11-10', '08:00', 'UTC')).toBe('2026-11-10T08:00:00.000Z')
  })
})

import { maskPhone, isValidPhone, titleCase } from './format'
describe('telefone e nomes', () => {
  it('máscara aceita só números', () => { expect(maskPhone('abc(91)99999-0000x')).toBe('(91) 99999-0000'); expect(maskPhone('9')).toBe('(9') })
  it('valida telefone', () => { expect(isValidPhone('(91) 99999-0000')).toBe(true); expect(isValidPhone('911919119911')).toBe(false) })
  it('capitaliza nomes', () => { expect(titleCase('joão da SILVA')).toBe('João da Silva') })
})
