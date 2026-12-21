import { Card } from '@/components/ui'

// Placeholder for screens built in later phases; keeps every nav target a real route.
export function Stub({ name }: { name: string }) {
  return <Card className="p-8 text-center text-mute">{name} estará disponible pronto.</Card>
}
