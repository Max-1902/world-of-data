// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Sidebar, { navTree } from './Sidebar'
import { GROUP_ORDER, GROUP_SECTIONS, PANEL_MAP } from '../panels/registry'
import { installLocalStorage } from '../test/helpers'

const base = { activeGroup: 'overview' as const, onGroupChange: () => {} }
const mainNav = () => screen.getByRole('navigation', { name: 'Main' })
const entry = (name: string) => within(mainNav()).getByRole('button', { name: new RegExp(`^${name.replace(/[&()]/g, '\\$&')}$`) })

beforeEach(() => { installLocalStorage() })


describe('navTree', () => {
  it('lists every workspace once, in the registry order, under the one name it goes by everywhere', () => {
    expect(navTree().map(w => w.name)).toEqual(GROUP_ORDER.map(w => w.name))
    expect(navTree().map(w => w.name)).toEqual(['Forecasts & analysis', 'Economy', 'Countries', 'Risk', 'Security & defence', 'Infrastructure & hazards', 'News'])
  })

  it('lists each workspace\'s sections in dock order, each opening on a panel of that section', () => {
    for (const w of navTree()) {
      if (w.sections.length === 0) continue
      expect(w.sections.map(s => s.id)).toEqual(GROUP_SECTIONS[w.id].map(s => s.id))
      for (const s of w.sections) {
        const panel = PANEL_MAP.get(s.firstPanel)!
        expect([panel.group, panel.section]).toEqual([w.id, s.id])
      }
    }
  })

  it('does not repeat a single-section workspace underneath itself', () => {
    expect(navTree().find(w => w.id === 'country')!.sections).toEqual([])
  })
})

describe('Sidebar', () => {
  it('reads Outlook, Map, then every workspace with its sections, then All datasets', () => {
    render(<Sidebar {...base} />)
    const labels = within(mainNav()).getAllByRole('button').map(b => b.textContent).filter(Boolean)
    expect(labels.slice(0, 3)).toEqual(['Outlook', 'Map', 'Forecasts & analysis'])
    expect(labels).toContain('What drives growth')
    expect(labels).toContain('How shocks spread')
    expect(labels).toContain('Your countries')
    expect(labels.indexOf('Economy')).toBeLessThan(labels.indexOf('Markets today'))
    expect(screen.getByRole('button', { name: 'All datasets' })).toBeTruthy()
  })

  it('starts with the economic core only; the background workspaces unfold on request and stay that way', () => {
    const { unmount } = render(<Sidebar {...base} isHome />)
    const more = () => screen.getByRole('button', { name: 'Background data' })
    expect(within(mainNav()).queryByRole('button', { name: 'Security & defence' })).toBeNull()
    expect(entry('Economy')).toBeTruthy()
    expect(more().getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more())
    expect(entry('Security & defence')).toBeTruthy()
    unmount()
    render(<Sidebar {...base} isHome />)
    expect(entry('News')).toBeTruthy()
  })

  it('shows the background workspaces while one of them is open', () => {
    render(<Sidebar {...base} activeGroup="news" />)
    expect(entry('News').getAttribute('aria-current')).toBe('page')
  })

  it('opens a workspace from its entry and leaves for Outlook or Map', () => {
    const onHome = vi.fn(), onMap = vi.fn(), onGroupChange = vi.fn()
    render(<Sidebar {...base} onHome={onHome} onMap={onMap} onGroupChange={onGroupChange} />)
    fireEvent.click(entry('Countries'))
    expect(onGroupChange).toHaveBeenCalledWith('country')
    fireEvent.click(entry('Security & defence'))
    expect(onGroupChange).toHaveBeenLastCalledWith('security')
    fireEvent.click(entry('Outlook'))
    fireEvent.click(entry('Map'))
    expect(onHome).toHaveBeenCalledOnce()
    expect(onMap).toHaveBeenCalledOnce()
  })

  it('opens a section in its workspace, on a panel of that section', () => {
    const onGroupChange = vi.fn(), onFocusPanel = vi.fn()
    render(<Sidebar {...base} onGroupChange={onGroupChange} onFocusPanel={onFocusPanel} />)
    fireEvent.click(entry('What drives growth'))
    expect([onGroupChange.mock.lastCall![0], onFocusPanel.mock.lastCall![0]]).toEqual(['markets', 'drivers'])
    fireEvent.click(entry('Forecasts'))
    expect([onGroupChange.mock.lastCall![0], onFocusPanel.mock.lastCall![0]]).toEqual(['analysis', 'predictions'])
    fireEvent.click(entry('Your countries'))
    expect([onGroupChange.mock.lastCall![0], onFocusPanel.mock.lastCall![0]]).toEqual(['overview', 'watchlist'])
  })

  it('marks the page you are on and the section you are reading, and nothing elsewhere', () => {
    const { rerender } = render(<Sidebar {...base} activeGroup="markets" currentSection="trade" />)
    expect(entry('Economy').getAttribute('aria-current')).toBe('page')
    expect(entry('Trade').getAttribute('aria-current')).toBe('location')
    expect(entry('Minerals & mining').getAttribute('aria-current')).toBeNull()
    expect(entry('Outlook').getAttribute('aria-current')).toBeNull()
    rerender(<Sidebar {...base} activeGroup="markets" currentSection="trade" isHome />)
    expect(entry('Outlook').getAttribute('aria-current')).toBe('page')
    expect(entry('Economy').getAttribute('aria-current')).toBeNull()
    expect(entry('Trade').getAttribute('aria-current')).toBeNull()
    rerender(<Sidebar {...base} activeGroup="markets" isMap />)
    expect(entry('Map').getAttribute('aria-current')).toBe('page')
  })

  it('collapses and expands a workspace\'s sections, and remembers it', () => {
    const { unmount } = render(<Sidebar {...base} />)
    const caret = screen.getByRole('button', { name: 'Collapse Economy' })
    expect(caret.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(caret)
    expect(screen.queryByRole('button', { name: 'Markets today' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Expand Economy' }).getAttribute('aria-expanded')).toBe('false')
    unmount()
    render(<Sidebar {...base} />)
    expect(screen.queryByRole('button', { name: 'Markets today' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Expand Economy' }))
    expect(screen.getByRole('button', { name: 'Markets today' })).toBeTruthy()
  })

  it('opens the panel library from All datasets', () => {
    const onOpenLibrary = vi.fn()
    render(<Sidebar {...base} onOpenLibrary={onOpenLibrary} />)
    fireEvent.click(screen.getByRole('button', { name: 'All datasets' }))
    expect(onOpenLibrary).toHaveBeenCalledOnce()
  })
})

describe('Sidebar on a phone (drawer)', () => {
  it('is a closed drawer by default, with no scrim', () => {
    render(<Sidebar {...base} />)
    expect(screen.getByRole('complementary', { name: 'Main navigation' }).className).not.toContain('mobile-open')
    expect(screen.queryByRole('button', { name: 'Close menu' })).toBeNull()
  })

  it('opens with a scrim and closes from the scrim', () => {
    const onMobileClose = vi.fn()
    render(<Sidebar {...base} mobileOpen onMobileClose={onMobileClose} />)
    expect(screen.getByRole('complementary', { name: 'Main navigation' }).className).toContain('mobile-open')
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }))
    expect(onMobileClose).toHaveBeenCalledOnce()
  })

  it('closes on Escape, and ignores Escape while closed', () => {
    const onMobileClose = vi.fn()
    const { rerender } = render(<Sidebar {...base} onMobileClose={onMobileClose} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onMobileClose).not.toHaveBeenCalled()
    rerender(<Sidebar {...base} mobileOpen onMobileClose={onMobileClose} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onMobileClose).toHaveBeenCalledOnce()
  })

  it('closes after choosing a destination or section, but not when folding one', () => {
    const onMobileClose = vi.fn()
    render(<Sidebar {...base} mobileOpen onMobileClose={onMobileClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse News' }))
    expect(onMobileClose).not.toHaveBeenCalled()
    fireEvent.click(entry('Countries'))
    fireEvent.click(entry('Nuclear'))
    expect(onMobileClose).toHaveBeenCalledTimes(2)
  })
})
