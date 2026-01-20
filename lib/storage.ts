import { TripState } from "@/types/trip"

const KEY = "trip-state"

export function loadTrip(): TripState {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : {
        name: "Eductour",
        people: [],
        vehicles: [],
    }
}

export function saveTrip(trip: TripState) {
    localStorage.setItem(KEY, JSON.stringify(trip))
}

export function deleteTrip() {
    localStorage.removeItem(KEY)
}

export function resetTrip() {
    localStorage.removeItem(KEY)
}