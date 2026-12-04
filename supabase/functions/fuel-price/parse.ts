// Parser for the DESNZ weekly road fuel prices CSV. Kept separate from the
// function entry point so it can be tested on its own.

export interface FuelPrice {
  week: string
  petrolPpl: number
  dieselPpl: number
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        quoted = !quoted
      }
    } else if (ch === ',' && !quoted) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

// Accepts dd/mm/yyyy, yyyy-mm-dd, or anything Date can parse (e.g. "2 Apr 2018").
function parseDate(value: string): Date | null {
  const dmy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])
    return new Date(Date.UTC(year, Number(dmy[2]) - 1, Number(dmy[1])))
  }
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

const toNumber = (v: string | undefined) => {
  const n = Number((v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function parseFuelCsv(csv: string): FuelPrice {
  const rows = csv
    .split(/\r?\n/)
    .map(parseCsvLine)
    .filter((r) => r.some((c) => c !== ''))

  // Find the header row and the pump-price columns by name, falling back to
  // the published layout (date, petrol, diesel, ...) if no header matches.
  let headerIndex = rows.findIndex(
    (r) => r.some((c) => /ulsp|petrol/i.test(c)) && r.some((c) => /ulsd|diesel/i.test(c)),
  )
  let petrolCol = 1
  let dieselCol = 2
  if (headerIndex >= 0) {
    const header = rows[headerIndex]
    const pick = (fuel: RegExp) => {
      const pump = header.findIndex((c) => fuel.test(c) && /pump|price/i.test(c) && !/duty|vat/i.test(c))
      return pump >= 0 ? pump : header.findIndex((c) => fuel.test(c))
    }
    petrolCol = pick(/ulsp|petrol/i)
    dieselCol = pick(/ulsd|diesel/i)
  } else {
    headerIndex = -1
  }

  let best: { date: Date; row: string[] } | null = null
  let lastValid: string[] | null = null
  for (const row of rows.slice(headerIndex + 1)) {
    if (toNumber(row[petrolCol]) == null || toNumber(row[dieselCol]) == null) continue
    lastValid = row
    const date = parseDate(row[0])
    if (date && (!best || date > best.date)) best = { date, row }
  }

  const row = best?.row ?? lastValid
  if (!row) throw new Error('Could not find fuel prices in the published CSV.')

  return {
    week: best ? best.date.toISOString().slice(0, 10) : row[0],
    petrolPpl: toNumber(row[petrolCol])!,
    dieselPpl: toNumber(row[dieselCol])!,
  }
}
