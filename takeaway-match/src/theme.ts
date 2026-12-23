export const color = {
  ink: '#1F1235',
  muted: '#6B6180',
  paper: '#FFFFFF',
  wash: '#F3EFF9',
  line: '#DDD5EA',
  brand: '#E8204E',
  yes: '#0B8A5B',
}

/** Card colours by food type: [background, text]. */
const categories: Record<string, [string, string]> = {
  burger: ['#FFC629', color.ink],
  chicken: ['#D9202B', '#FFFFFF'],
  pizza: ['#0E6B4F', '#FFFFFF'],
  sandwich: ['#8FD16A', color.ink],
  asian: ['#5B2A86', '#FFFFFF'],
  mexican: ['#FF7A3D', color.ink],
  kebab: ['#0F6E8C', '#FFFFFF'],
  chippy: ['#2B4FD8', '#FFFFFF'],
  curry: ['#F29C1F', color.ink],
  dessert: ['#FF9EC4', color.ink],
  local: ['#1F1235', '#FFFFFF'],
}

export function cardColors(category: string) {
  const [background, text] = categories[category] ?? categories.local
  return { background, text }
}
