export type Person = {
    id: string
    name: string
    canDrive: boolean
}

export type Vehicle = {
    id: string
    name: string
    seats: number
    occupants: string[]
}

export type TripState = {
    name: string
    people: Person[]
    vehicles: Vehicle[]
}
