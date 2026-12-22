import { Suspense } from 'react'
import { GmailCallback } from './gmail-callback'

export default function Page() {
  return <Suspense><GmailCallback /></Suspense>
}
