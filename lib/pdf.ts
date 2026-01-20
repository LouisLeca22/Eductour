import { TripState } from "@/types/trip"
import { PDFDocument, rgb, StandardFonts } from "pdf-lib"

export async function generateTripPDF(trip: TripState) {
    const pdfDoc = await PDFDocument.create()
    const pageWidth = (29.7 / 2.54) * 72 // 29,7 cm → points
    const pageHeight = (21 / 2.54) * 72  // 21 cm → points (paysage)
    const page = pdfDoc.addPage([pageWidth, pageHeight])

    const font = await pdfDoc.embedFont(StandardFonts.TimesRoman)
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    // Titre du trip centré en haut
    const titleFontSize = 24
    const titleWidth = font.widthOfTextAtSize(trip.name, titleFontSize)
    const titleX = (pageWidth - titleWidth) / 2
    const titleY = pageHeight - 40
    page.drawText(trip.name, {
        x: titleX,
        y: titleY,
        size: titleFontSize,
        font,
        color: rgb(0, 0, 0),
    })

    // Grille : 3 véhicules par ligne, max 2 lignes
    const vehiclesPerRow = 3
    const maxRows = 2
    const rowHeight = 200
    const colWidth = pageWidth / vehiclesPerRow

    trip.vehicles.forEach((vehicle, index) => {
        const col = index % vehiclesPerRow
        const row = Math.floor(index / vehiclesPerRow)
        if (row >= maxRows) return // ignore au-delà de 2 lignes

        const x = col * colWidth + 60
        const y = titleY - 60 - row * rowHeight

        // Nom du véhicule souligné
        const vehicleFontSize = 14
        page.drawText(vehicle.name, { x, y, size: vehicleFontSize, font })
        const nameWidth = font.widthOfTextAtSize(vehicle.name, vehicleFontSize)
        page.drawLine({
            start: { x, y: y - 2 },
            end: { x: x + nameWidth, y: y - 2 },
            thickness: 1,
            color: rgb(0, 0, 0),
        })

        // Occupants
        const occupants = trip.people.filter(p => vehicle.occupants.includes(p.id))
        const driver = occupants.find(p => p.canDrive)
        const passengers = occupants.filter(p => !p.canDrive)

        let occupantY = y - 30

        // Conducteur en gras
        if (driver) {
            page.drawText(`${driver.name} (conducteur)`, {
                x,
                y: occupantY,
                size: 12,
                font: fontBold,
                color: rgb(0, 0, 0),
            })
            occupantY -= 18
        }

        // Passagers
        passengers.forEach(p => {
            page.drawText(p.name, {
                x,
                y: occupantY,
                size: 12,
                font,
                color: rgb(0, 0, 0),
            })
            occupantY -= 16
        })
    })

    const pdfBytes = await pdfDoc.save()
    const bytesArray = new Uint8Array(pdfBytes)
    const blob = new Blob([bytesArray], { type: "application/pdf" })
    return URL.createObjectURL(blob)
}
