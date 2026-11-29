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

  // Capture the visible bill section at 3x scale with unconstrained height
  const canvas = await html2canvas(element, {
    scale: 3,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    scrollY: -window.scrollY,
    scrollX: -window.scrollX,
    windowWidth: document.documentElement.offsetWidth,
    windowHeight: document.documentElement.offsetHeight,
    onclone: (clonedDoc) => {
      const clonedEl = clonedDoc.getElementById("print-receipt-section");
      if (clonedEl) {
        clonedEl.style.height = "auto";
        clonedEl.style.maxHeight = "none";
        clonedEl.style.overflow = "visible";
        clonedEl.style.paddingBottom = "36px"; // Guarantee ample bottom space so timings/note never touch edge

        // Unconstrain all parents in the cloned document so modal overflow never clips
        let parent = clonedEl.parentElement;
        while (parent) {
          parent.style.overflow = "visible";
          parent.style.maxHeight = "none";
          parent.style.height = "auto";
          parent = parent.parentElement;
        }
      }
    }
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

  // Safe maximum printable dimensions on A4 ensuring generous margins on all 4 sides
  const maxPdfWidth = 176;  // 17mm left & right margins
  const maxPdfHeight = 268; // 14.5mm top & bottom margins

  const imgRatio = canvas.width / canvas.height;

  let pdfWidth = maxPdfWidth;
  let pdfHeight = pdfWidth / imgRatio;

  // Scale down proportionally if height exceeds printable height so the full bill fits on 1 page!
  if (pdfHeight > maxPdfHeight) {
    pdfHeight = maxPdfHeight;
    pdfWidth = pdfHeight * imgRatio;
  }

  // Center horizontally and vertically on the A4 page
  const marginX = (pageWidth - pdfWidth) / 2;
  const marginY = (pageHeight - pdfHeight) / 2;

  pdf.addImage(imgData, "JPEG", marginX, marginY, pdfWidth, pdfHeight, undefined, "FAST");

  // Directly save the real PDF file to the user's downloads
  const filename = `Hotel_Devang_Provisional_Bill_${booking?.bookingId || "Receipt"}.pdf`;
  pdf.save(filename);
}
