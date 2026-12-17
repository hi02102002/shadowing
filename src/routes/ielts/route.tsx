import { Outlet, createFileRoute } from '@tanstack/react-router'

import { IeltsTabs } from '#/components/ielts-tabs'

/** khung chung của mục IELTS: thanh tab các kỹ năng, nội dung từng tab bên dưới */
export const Route = createFileRoute('/ielts')({
  component: IeltsLayout,
})

function IeltsLayout() {
  return (
    <>
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <IeltsTabs />
      </div>
      <Outlet />
    </>
  )
}
