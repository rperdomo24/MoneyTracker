import { notFound } from 'next/navigation'
import { UiKit } from './ui-kit'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <UiKit />
}
