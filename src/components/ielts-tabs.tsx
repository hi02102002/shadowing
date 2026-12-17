import { Link } from '@tanstack/react-router'

const TABS = [
  { to: '/ielts', label: 'Tổng quan', exact: true },
  { to: '/ielts/listening', label: 'Listening' },
  { to: '/ielts/reading', label: 'Reading' },
  { to: '/ielts/writing', label: 'Writing' },
  { to: '/ielts/speaking', label: 'Speaking' },
  { to: '/ielts/vocab', label: 'Từ vựng' },
] as const

/** các phần của mục IELTS, mọi thứ luyện thi nằm sau thanh này */
export function IeltsTabs() {
  const tab =
    'shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground no-underline transition-colors hover:text-foreground'
  return (
    <nav className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1">
      {TABS.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: 'exact' in t, includeSearch: false }}
          className={tab}
          activeProps={{ className: 'bg-background text-foreground shadow-sm' }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
