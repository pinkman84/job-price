import { supabase } from './supabase'

export type FuelType = 'diesel' | 'petrol'

const LITRES_PER_UK_GALLON = 4.54609
const METRES_PER_MILE = 1609.344

export interface TravelInputs {
  oneWayMiles: number
  oneWayMinutes: number
  workers: number
  days: number
  vehicles: number
  workdayHours: number
  travelRateHourly: number
  vehicleMpg: number
  fuelPricePpl: number
}

export interface TravelBreakdown {
  roundTripHours: number
  roundTripMiles: number
  workingHoursPerDay: number
  totalTravelHours: number
  travelCost: number
  totalMiles: number
  litres: number
  fuelCost: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function computeTravel(i: TravelInputs): TravelBreakdown {
  const roundTripHours = (2 * i.oneWayMinutes) / 60
  const roundTripMiles = 2 * i.oneWayMiles
  const totalTravelHours = roundTripHours * i.workers * i.days
  const totalMiles = roundTripMiles * i.days * i.vehicles
  const litres = i.vehicleMpg > 0 ? (totalMiles / i.vehicleMpg) * LITRES_PER_UK_GALLON : 0

  return {
    roundTripHours,
    roundTripMiles,
    workingHoursPerDay: Math.max(0, i.workdayHours - roundTripHours),
    totalTravelHours,
    travelCost: round2(totalTravelHours * i.travelRateHourly),
    totalMiles,
    litres,
    fuelCost: round2((litres * i.fuelPricePpl) / 100),
  }
}

export function formatHours(hours: number) {
  const totalMinutes = Math.round(hours * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

// The two auto-generated "travel" line items, derived from the job's travel
// inputs. Lines that would come to nothing are left out.
export function travelLineItems(i: TravelInputs, b: TravelBreakdown) {
  const lines: { description: string; quantity: number; unitCost: number }[] = []

  if (b.totalTravelHours > 0 && i.travelRateHourly > 0) {
    lines.push({
      description: `Travel time — ${formatHours(b.roundTripHours)} round trip/day × ${plural(i.workers, 'worker')} × ${plural(i.days, 'day')}`,
      quantity: round2(b.totalTravelHours),
      unitCost: i.travelRateHourly,
    })
  }

  if (b.fuelCost > 0) {
    lines.push({
      description: `Fuel — ${Math.round(b.totalMiles)} mi @ ${i.vehicleMpg} mpg, ${i.fuelPricePpl}p/L`,
      quantity: 1,
      unitCost: b.fuelCost,
    })
  }

  return lines
}

async function invokeError(error: unknown) {
  // FunctionsHttpError carries the function's JSON body in `context`.
  const context = (error as { context?: Response }).context
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json()
      if (body?.error) return String(body.error)
    } catch {
      // fall through
    }
  }
  return error instanceof Error ? error.message : 'Request failed'
}

export async function fetchRoute(origin: string, destination: string) {
  const { data, error } = await supabase.functions.invoke('travel-estimate', { body: { origin, destination } })
  if (error) throw new Error(await invokeError(error))
  return {
    oneWayMiles: round2(data.distanceMeters / METRES_PER_MILE),
    oneWayMinutes: Math.round(data.durationSeconds / 60),
  }
}

export interface FuelPrice {
  week: string
  petrolPpl: number
  dieselPpl: number
}

export async function fetchFuelPrice(): Promise<FuelPrice> {
  const { data, error } = await supabase.functions.invoke('fuel-price', { method: 'GET' })
  if (error) throw new Error(await invokeError(error))
  return data
}
