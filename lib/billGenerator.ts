import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { HOTEL_LOGO_BASE64 } from "./logoBase64";

export function getNights(inDate: string | Date, outDate: string | Date): number {
  if (!inDate || !outDate) return 1;
  const start = new Date(inDate);
  const end = new Date(outDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diff = Math.abs(end.getTime() - start.getTime());
  return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export async function downloadBillPdf(booking: any): Promise<void> {
  const element = document.getElementById("print-receipt-section");
  if (!element) {
    throw new Error("Invoice bill section not found");
  }

  // Ensure all fonts and images inside element are ready
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore if browser doesn't support font ready promise
    }
  }

  // Capture the visible bill section at 3x scale for ultra-crisp resolution
  const canvas = await html2canvas(element, {
    scale: 3,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    scrollY: 0,
    scrollX: 0
  });

  const imgData = canvas.toDataURL("image/jpeg", 0.98);

  // Initialize jsPDF in A4 format (210mm x 297mm)
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = 210;
  const pageHeight = 297;

  // Clean, elegant page margins
  const marginX = 14; // 14mm left/right margin
  const pdfWidth = pageWidth - (marginX * 2); // 182mm
  const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

  const marginY = 12; // 12mm top margin

  pdf.addImage(imgData, "JPEG", marginX, marginY, pdfWidth, pdfHeight, undefined, "FAST");

  // Directly save the real PDF file to the user's downloads
  const filename = `Hotel_Devang_Provisional_Bill_${booking?.bookingId || "Receipt"}.pdf`;
  pdf.save(filename);
}
