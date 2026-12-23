// The API names its system categories (and the movements built from them) in English.
const NAMES: readonly (readonly [RegExp, string])[] = [
  [/^Uncategorized( - (Income|Expense))?$/i, 'Sin categoría'],
  [/^Initial Balance( - (Income|Expense))?$/i, 'Saldo inicial'],
  [/^Balance Adjustment( - (Income|Expense))?$/i, 'Ajuste de saldo'],
]
const TRANSFERS: readonly (readonly [RegExp, string])[] = [
  [/^Credit Payment (?=(to|from) )/, 'Pago de tarjeta '],
  [/^Credit Advance (?=(to|from) )/, 'Avance de tarjeta '],
  [/^(Account )?Transfer (?=(to|from) )/, 'Transferencia '],
]
export function systemName(name: string): string {
  const known = NAMES.find(([re]) => re.test(name))?.[1]
  if (known) return known
  const transfer = TRANSFERS.find(([re]) => re.test(name))
  return transfer ? name.replace(transfer[0], transfer[1]).replace(/^(.+?) from (.+) to (?=.)/, '$1 de $2 a ').replace(/^(.+?) to /, '$1 a ').replace(/^(.+?) from /, '$1 de ') : name
}

// The report's two English sentences; anything else is shown as it comes.
export function recommendationText(message: string): string {
  let m = message.match(/^Using (.+) for matching purchases could have earned (.+) more in benefits\.$/)
  if (m) return `Con ${m[1] === 'another card' ? 'otra tarjeta' : m[1]} en esas compras habrías ganado ${m[2]} más en beneficios.`
  m = message.match(/^Your highest spending category was (.+) with (.+)\. Consider setting a budget for it\.$/)
  return m ? `Donde más gastaste fue ${systemName(m[1]!)}: ${m[2]}. Conviene ponerle un presupuesto.` : message
}
