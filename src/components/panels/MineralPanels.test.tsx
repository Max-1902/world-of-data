// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'

const m = vi.hoisted(() => ({ latest: vi.fn(), year: vi.fn(), history: vi.fn(), rents: vi.fn() }))
vi.mock('../../services/minerals', async orig => ({ ...await orig<typeof import('../../services/minerals')>(), fetchLatestMining: m.latest, fetchMiningYear: m.year, fetchMineralHistory: m.history }))
vi.mock('../../services/resources', () => ({ fetchResourceRents: m.rents }))
import { parseMiningYear } from '../../services/minerals'
import { MineralProducersPanel, ResourcesPanel } from './MineralPanels'

const year = (y: number, cl: number, pe: number) => parseMiningYear([['CL', cl], ['PE', pe]].map(([c, q]) => ({
  properties: { country_iso2_code: c as string, bgs_commodity_trans: 'copper, mine', quantity: q as number, units: 'tonnes (metal content)' },
})), y)

beforeEach(() => {
  m.latest.mockReset().mockResolvedValue(year(2024, 3e6, 1e6))
  m.year.mockReset().mockResolvedValue(year(2014, 2e6, 2e6))
  m.history.mockReset().mockResolvedValue([{ year: 2023, value: 1, note: 'Break in series.' }, { year: 2024, value: 2, note: null }])
  m.rents.mockReset().mockResolvedValue([])
})

describe('ResourcesPanel', () => {
  it('shows a country\'s output with change and share, its reserves, and the history on click', async () => {
    render(<ResourcesPanel />)
    const r = (await screen.findByRole('button', { name: 'Copper (mined)' })).closest('tr')!
    expect(within(r).getByText('3 Mt')).toBeTruthy()
    expect(await within(r).findByText('+50%')).toBeTruthy()
    expect(within(r).getByText('75%')).toBeTruthy()
    expect(m.year).toHaveBeenCalledWith(2014)
    expect(screen.getByText('Reserves and capacity')).toBeTruthy()
    fireEvent.click(within(r).getByRole('button'))
    expect(await screen.findByText(/Counted differently from 2023 on/)).toBeTruthy()
  })

  it('still shows USGS figures, and says so, when BGS is down', async () => {
    m.latest.mockResolvedValue(null)
    render(<ResourcesPanel />)
    expect(await screen.findByText(/British Geological Survey could not be reached/)).toBeTruthy()
    expect(screen.getByText('Lithium')).toBeTruthy()
  })

  it('switches country and lists its export controls', async () => {
    render(<ResourcesPanel />)
    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'ID' } })
    expect(await screen.findByText(/lists no mineral output for Indonesia/)).toBeTruthy()
    expect(screen.getByText(/nickel ore \(2020\)/)).toBeTruthy()
  })
})

describe('territories', () => {
  it('can pick New Caledonia, with its USGS nickel figures', async () => {
    render(<ResourcesPanel />)
    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'NC' } })
    expect(await screen.findByText('Nickel')).toBeTruthy()
  })
})

describe('MineralProducersPanel', () => {
  it('lists every producer of a mineral with amounts, largest first', async () => {
    render(<MineralProducersPanel />)
    expect(await screen.findByText(/Listed output: 4 Mt from 2 countries/)).toBeTruthy()
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Chile', 'Peru'])
    expect(await screen.findByText('−50%')).toBeTruthy()
  })
  it('says when the source is down', async () => {
    m.latest.mockResolvedValue(null)
    render(<MineralProducersPanel />)
    expect(await screen.findByRole('alert')).toBeTruthy()
  })
})
