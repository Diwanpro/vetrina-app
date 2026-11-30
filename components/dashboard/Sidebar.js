'use client'

import { useDashboardSession } from './SessionProvider'
import { NAV_ITEMS, visibleNavItems, isNavItemActive } from './navItems'
import NavGroup from './NavGroup'
import OrdersBadge from './OrdersBadge'

export default function Sidebar({ active }) {
  const ctx = useDashboardSession()
  const items = visibleNavItems(NAV_ITEMS, ctx?.role)

  const link = item => {
    const Icon = item.icon
    const isActive = isNavItemActive(item, active)
    return (
      <a
        key={item.href}
        href={item.href}
        aria-current={isActive ? 'page' : undefined}
        className={`relative w-full flex flex-col items-center justify-center rounded-xl py-2 px-1 transition ${
          isActive ? 'bg-gold/15 text-gold' : 'text-neutral-400 hover:bg-white/5 hover:text-neutral-200'
        }`}
      >
        <Icon className="w-[18px] h-[18px]" />
        {item.badge === 'orders' && <OrdersBadge className="end-1.5" />}
        <span className="mt-1 text-[9px] leading-tight text-center">{item.label}</span>
      </a>
    )
  }

  return (
    <aside className="hidden md:flex w-[84px] shrink-0 flex-col items-center border-l border-white/5 bg-[#161616] py-3 h-dvh overflow-y-auto sticky top-0">
      {/* The rail is 84px wide: at 72px the logo is as wide as the buttons under it. */}
      <img
        src="/vetrina-logo-full.png"
        alt="Vetrina"
        width="72"
        height="52"
        className="h-auto w-[72px] max-w-full shrink-0 bg-transparent object-contain mb-3"
      />
      <nav className="flex flex-col items-center gap-1 w-full px-1.5">
        {items.map(item => item.children
          ? <NavGroup key={item.label} label={item.label}>{item.children.map(link)}</NavGroup>
          : link(item))}
      </nav>
      {/* Developer signature, pinned to the foot of the rail. Lazy, so phones
          (where the rail is hidden) never download it. */}
      <div className="mt-auto shrink-0 pt-3">
        <img
          src="/attia-logo.png"
          alt="Attia Web Solution"
          width="40"
          height="23"
          loading="lazy"
          decoding="async"
          className="h-auto w-10 bg-transparent object-contain"
        />
      </div>
    </aside>
  )
}
