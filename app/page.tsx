"use client"
import { useMemo } from "react"

import { useState, useEffect } from "react"
import { TripState, Person, Vehicle } from "@/types/trip"
import { loadTrip, saveTrip, resetTrip } from "@/lib/storage"
import { DndContext, useDraggable, useDroppable, DragEndEvent } from "@dnd-kit/core"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { generateTripPDF } from "@/lib/pdf"



// Composant draggable pour une personne
function PersonCard({ person }: { person: Person }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: person.id,
  })
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  }
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={style}
      className="p-2 bg-slate-100 rounded mb-1 cursor-grab"
    >
      {person.name} {person.canDrive && "(C)"}
    </div>
  )
}

// Composant droppable pour un véhicule ou pool
function DroppableZone({
  id,
  children,
  label,
}: {
  id: string
  children: React.ReactNode
  label: string
}) {
  const { isOver, setNodeRef } = useDroppable({ id })


  return (
    <div
      ref={setNodeRef}
      className={`p-4 border rounded min-h-[100px] ${isOver ? "bg-blue-100" : "bg-white"
        }`}
    >
      <h3 className="font-bold mb-2">{label}</h3>
      {children}
    </div>
  )
}

export default function TripPage() {
  const [trip, setTrip] = useState<TripState>({
    name: "Mon Eductour",
    people: [],
    vehicles: [],
  })

  const handleDownloadPDF = async () => {
    const url = await generateTripPDF(trip)
    const a = document.createElement("a")
    a.href = url
    a.download = `${trip.name}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const stored = loadTrip()
    if (stored) setTrip(stored)
  }, [])

  useEffect(() => {
    saveTrip(trip)
  }, [trip])

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(null), 3000)
    return () => clearTimeout(timer)
  }, [error])

  // Ajouter personne
  const [newPersonName, setNewPersonName] = useState("")
  const [newPersonDriver, setNewPersonDriver] = useState(false)


  // derive pool from current trip state
  const pool = useMemo(() => {
    return trip.people.filter((p) => !trip.vehicles.some((v) => v.occupants.includes(p.id)))
  }, [trip.people, trip.vehicles])

  const poolEmpty = pool.length === 0

  const allVehiclesFull = trip.vehicles.length > 0 && trip.vehicles.every(
    (v) => v.occupants.length >= v.seats
  )

  const canDownloadPDF = allVehiclesFull && poolEmpty


  const addPerson = () => {
    if (!newPersonName) return
    setTrip((prev) => ({
      ...prev,
      people: [
        ...prev.people,
        { id: Date.now().toString(), name: newPersonName, canDrive: newPersonDriver },
      ],
    }))
    setNewPersonName("")
    setNewPersonDriver(false)
  }

  // Ajouter véhicule
  const [newVehicleName, setNewVehicleName] = useState("")
  const [newVehicleSeats, setNewVehicleSeats] = useState(4)
  const addVehicle = () => {
    if (trip.vehicles.length >= 5) {
      setError("Impossible d'ajouter plus de 5 véhicules")
      return
    }
    if (!newVehicleName) return
    setTrip((prev) => ({
      ...prev,
      vehicles: [
        ...prev.vehicles,
        { id: Date.now().toString(), name: newVehicleName, seats: newVehicleSeats, occupants: [] },
      ],
    }))
    setNewVehicleName("")
    setNewVehicleSeats(4)
  }

  // Reset complet
  const handleReset = () => {
    resetTrip()
    setTrip({ name: "Eductour", people: [], vehicles: [] })
  }

  const canAddToVehicle = (personToAdd: Person, targetVehicle: Vehicle) => {
    const occupants = trip.people.filter(p => targetVehicle.occupants.includes(p.id))

    // nombre de conducteurs déjà dans le véhicule
    const driversCount = occupants.filter(p => p.canDrive).length
    // nombre de non-conducteurs déjà dans le véhicule
    const nonDriversCount = occupants.filter(p => !p.canDrive).length

    // Si la personne est conducteur
    if (personToAdd.canDrive) {
      if (driversCount >= 1) return false // un conducteur max
    } else {
      // personne non conducteur
      if (nonDriversCount >= targetVehicle.seats - 1) return false // pas dépasser la limite de non-conducteurs
    }

    // Si la voiture est pleine au total
    if (occupants.length >= targetVehicle.seats) return false

    return true
  }

  // Drag & drop
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return
    const personId = active.id as string
    const targetId = over.id as string // pool ou vehicle id

    setTrip((prev) => {
      const person = prev.people.find(p => p.id === personId)
      if (!person) return prev

      const newVehicles = prev.vehicles.map(v => ({
        ...v,
        occupants: v.occupants.filter(id => id !== personId),
      }))

      if (targetId !== "pool") {
        const vehicleIndex = newVehicles.findIndex((v) => v.id === targetId)
        if (vehicleIndex !== -1) {
          const targetVehicle = newVehicles[vehicleIndex]
          const person = prev.people.find((p) => p.id === personId)
          if (!person) return { ...prev }

          if (!canAddToVehicle(person, targetVehicle)) {
            setError("Impossible d’ajouter cette personne dans le véhicule : limites de conducteur/non-conducteurs")
            return { ...prev, vehicles: newVehicles }
          }

          // ajout autorisé
          newVehicles[vehicleIndex].occupants.push(personId)
        }
      }


      return { ...prev, vehicles: newVehicles }
    })

  }

  // // pool
  // const pool = trip.people.filter(
  //   (p) => !trip.vehicles.some((v) => v.occupants.includes(p.id))
  // )

  return (
    <main className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Nom du trip */}
      <Card>
        <CardHeader>
          <CardTitle>Nom de l&apos;eductour</CardTitle>
        </CardHeader>
        <CardContent>
          <Input
            value={trip.name}
            onChange={(e) => setTrip({ ...trip, name: e.target.value })}
          />
        </CardContent>
      </Card>

      {/* Ajouter personnes */}
      <Card>
        <CardHeader>
          <CardTitle>Ajouter une personne</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-2">
            <Input
              placeholder="Nom"
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
            />
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={newPersonDriver}
                onChange={(e) => setNewPersonDriver(e.target.checked)}
              />
              Conducteur
            </label>
            <Button onClick={addPerson}>Ajouter</Button>
          </div>
        </CardContent>
      </Card>

      {/* Ajouter véhicules */}
      <Card>
        <CardHeader>
          <CardTitle>Ajouter un véhicule</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-2">
            <Input
              placeholder="Nom véhicule"
              value={newVehicleName}
              onChange={(e) => setNewVehicleName(e.target.value)}
            />
            <Input
              type="number"
              min={3}
              max={10}
              step={1}
              value={newVehicleSeats}
              onChange={(e) => setNewVehicleSeats(Number(e.target.value))}
              className="w-20"
            />
            <Button onClick={addVehicle}>Ajouter</Button>
          </div>

        </CardContent>
      </Card>

      {/* Drag & Drop */}
      <DndContext onDragEnd={handleDragEnd}>
        <div className="flex gap-6">
          <DroppableZone id="pool" label="Pool de personnes">
            {pool.map((p) => (
              <PersonCard key={p.id} person={p} />
            ))}
          </DroppableZone>

          {trip.vehicles.map((v) => (
            <DroppableZone key={v.id} id={v.id} label={`${v.name} - ${v.occupants.length} / ${v.seats} places
`}>
              {v.occupants.map((pid) => {
                const person = trip.people.find((p) => p.id === pid)
                if (!person) return null
                return <PersonCard key={pid} person={person} />
              })}
            </DroppableZone>
          ))}
        </div>
      </DndContext>

      {/* Reset */}
      <Button variant="destructive" className="mr-3" onClick={handleReset}>
        Reset
      </Button>
      <Button onClick={handleDownloadPDF} disabled={!canDownloadPDF}>Télécharger</Button>
      {!canDownloadPDF && trip.vehicles.length > 0 && (
        <p className=" text-sm mt-1">
          Toutes les voitures doivent être remplies avant de pouvoir générer le PDF
        </p>
      )}
      {error && (
        <div className="fixed inset-0 w-[20vw] flex items-center justify-center z-50 pointer-events-none">
          <Alert
            variant="destructive"
            className="px-6 py-4 rounded-lg shadow-lg pointer-events-auto"
          >
            <AlertTitle className="font-bold text-lg">Erreur</AlertTitle>
            <AlertDescription className="text-white">{error}</AlertDescription>
          </Alert>
        </div>

      )}
    </main>
  )
}
