import { useEffect, useState } from 'react'
import { ChevronDown, Compass, Database, Flag, Globe2, Layers, MapPinned, Newspaper, Radar, ShieldHalf, TrendingUp, Activity } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PanelGroup } from '../panels/types'
import { GROUP_ORDER, GROUP_SECTIONS, panelsForGroup } from '../panels/registry'

interface Props {
  activeGroup: PanelGroup
  onGroupChange: (g: PanelGroup) => void
  isHome?: boolean
  onHome?: () => void
  /** the map destination is showing (it is not one of the dock workspaces) */
  isMap?: boolean
  onMap?: () => void
  onOpenLibrary?: () => void
  onFocusPanel?: (id: string) => void
  /** the section of the active workspace currently scrolled into view in the dock */
  currentSection?: string | null
  libraryOpen?: boolean
  /** phones only: the sidebar is an off-canvas drawer, opened from the top bar's menu button */
  mobileOpen?: boolean
  onMobileClose?: () => void
}

const ICON: Record<PanelGroup, LucideIcon> = {
  analysis: TrendingUp, markets: Activity, country: Flag, overview: Radar, security: ShieldHalf, geo: Layers, news: Newspaper,
}

const LS_BACKGROUND = 'ws-nav-background-open'
const LS_COLLAPSED = 'ws-nav-collapsed'
function loadCollapsed(): Set<PanelGroup> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LS_COLLAPSED) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((g): g is PanelGroup => GROUP_ORDER.some(w => w.id === g)) : [])
  } catch { return new Set() }
}

/**
 * The navigation tree, built from the panel registry so it can never drift from what the pages hold: every
 * workspace is one entry, and its sections (the numbered banners in the dock) are listed under it. A section
 * opens its workspace scrolled to that banner.
 */
export function navTree() {
  return GROUP_ORDER.map(w => {
    const panels = panelsForGroup(w.id)
    const sections = GROUP_SECTIONS[w.id]
      .map(s => ({ ...s, firstPanel: panels.find(p => p.section === s.id)?.id }))
      .filter((s): s is typeof s & { firstPanel: string } => !!s.firstPanel)
    // a workspace with a single section is one page: listing it again underneath adds nothing
    return { ...w, sections: sections.length > 1 ? sections : [] }
  })
}

function NavItem({ icon: Icon, label, active, onClick, title, sub = false }: {
  icon?: LucideIcon; label: string; active: boolean; onClick: () => void; title?: string; sub?: boolean
}) {
  return (
    <button className={`new-nav-item${sub ? ' sub' : ''}${active ? ' active' : ''}`} onClick={onClick} aria-current={active ? (sub ? 'location' : 'page') : undefined} title={title}>
      {Icon && <Icon size={17} strokeWidth={1.8} />}<span>{label}</span>
    </button>
  )
}

export default function Sidebar({ activeGroup, onGroupChange, isHome = false, onHome = () => {}, isMap = false, onMap = () => {}, onOpenLibrary = () => {}, onFocusPanel = () => {}, currentSection = null, libraryOpen = false, mobileOpen = false, onMobileClose = () => {} }: Props) {
  const [collapsed, setCollapsed] = useState<Set<PanelGroup>>(loadCollapsed)
  useEffect(() => { try { localStorage.setItem(LS_COLLAPSED, JSON.stringify([...collapsed])) } catch {} }, [collapsed])
  const toggle = (g: PanelGroup) => setCollapsed(prev => { const next = new Set(prev); if (!next.delete(g)) next.add(g); return next })

  // choosing a destination closes the phone drawer; on wider screens there is no drawer state to close
  const then = (fn: () => void) => () => { fn(); onMobileClose() }
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onMobileClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen, onMobileClose])
  const inDock = !isHome && !isMap

  // the background workspaces stay folded away until asked for, or until one of them is the page being read
  const [background, setBackground] = useState(() => { try { return localStorage.getItem(LS_BACKGROUND) === '1' } catch { return false } })
  const toggleBackground = () => setBackground(v => { try { localStorage.setItem(LS_BACKGROUND, v ? '0' : '1') } catch {} return !v })
  const tree = navTree()
  const inBackground = inDock && tree.some(w => !w.core && w.id === activeGroup)
  const showBackground = background || inBackground

  return (
    <>
    {mobileOpen && <button className="new-nav-scrim" onClick={onMobileClose} aria-label="Close menu" />}
    <aside id="main-navigation" className={`sidebar expanded new-sidebar${mobileOpen ? ' mobile-open' : ''}`} aria-label="Main navigation">
      <div className="new-brand">
        <div className="new-brand-mark"><Globe2 size={20} strokeWidth={1.8} /></div>
        <div><strong>World of Data</strong><small>The economic outlook, with its evidence</small></div>
      </div>

      <nav className="new-primary-nav" aria-label="Main">
        <NavItem icon={Compass} label="Outlook" title="The world's economic outlook at a glance" active={isHome} onClick={then(onHome)} />
        <NavItem icon={MapPinned} label="Map" title="Only the map: click a country for its overview, a city or region for its local outlook" active={!isHome && isMap} onClick={then(onMap)} />

        {tree.map((w, i) => {
          const firstBackground = !w.core && (i === 0 || !!tree[i - 1].core)
          const heading = firstBackground && (
            <button className="new-nav-more" onClick={toggleBackground} aria-expanded={showBackground} disabled={inBackground} title="Risk, security, infrastructure and news. Context for the outlook; none of it feeds a forecast.">
              <span>Background data</span><ChevronDown size={14} strokeWidth={1.8} className={showBackground ? 'open' : undefined} aria-hidden />
            </button>
          )
          if (!w.core && !showBackground) return heading ? <div key={w.id}>{heading}</div> : null
          const here = inDock && activeGroup === w.id
          const open = !collapsed.has(w.id)
          return (
            <div key={w.id} className={`new-nav-area${here ? ' here' : ''}`}>
              {heading}
              <div className="new-nav-area-head">
                <NavItem icon={ICON[w.id]} label={w.name} active={here} onClick={then(() => onGroupChange(w.id))} />
                {w.sections.length > 0 && (
                  <button className={`new-nav-caret${open ? ' open' : ''}`} onClick={() => toggle(w.id)} aria-expanded={open}
                    aria-label={`${open ? 'Collapse' : 'Expand'} ${w.name}`} title={open ? 'Hide its sections' : 'Show its sections'}>
                    <ChevronDown size={14} strokeWidth={1.8} />
                  </button>
                )}
              </div>
              {open && w.sections.length > 0 && (
                <div className="new-nav-subgroup" role="group" aria-label={`${w.name} sections`}>
                  {w.sections.map(s => (
                    <NavItem sub key={s.id} label={s.title} title={s.desc} active={here && currentSection === s.id}
                      onClick={then(() => { onGroupChange(w.id); onFocusPanel(s.firstPanel) })} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="new-sidebar-more">
        <NavItem icon={Database} label="All datasets" title="Every panel, searchable (P)" active={libraryOpen} onClick={then(onOpenLibrary)} />
      </div>
    </aside>
    </>
  )
}
