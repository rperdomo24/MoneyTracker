import { Suspense } from 'react'
import { AccountPage } from '@/components/accounts/account-page'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Suspense><AccountPage id={Number(id)} /></Suspense>
}
