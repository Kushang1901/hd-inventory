import { HOTEL_LOGO_BASE64 } from "./logoBase64";

function escapeHtml(text: any): string {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(dateVal: any): string {
  if (!dateVal) return "N/A";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString("en-US", { timeZone: "UTC" });
  } catch {
    return String(dateVal);
  }
}

export function getNights(inDate: string | Date, outDate: string | Date): number {
  if (!inDate || !outDate) return 1;
  const start = new Date(inDate);
  const end = new Date(outDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diff = Math.abs(end.getTime() - start.getTime());
  return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function generateBillHtml(booking: any): string {
  const nights = getNights(booking.checkIn, booking.checkOut);

  let subtotal = 0;
  if (booking.rooms && booking.rooms.length > 0) {
    subtotal = booking.rooms.reduce((acc: number, room: any) => {
      const qty = Number(room.quantity) || 1;
      const rate = Number(room.pricePerNight) || 0;
      return acc + (rate * qty * nights);
    }, 0);
  } else {
    subtotal = Math.round((Number(booking.totalAmount) || 0) / 1.05);
  }

  const gst = Math.ceil(subtotal * 0.05);
  const total = booking.totalAmount || (subtotal + gst);
  const advance = booking.paidAmount || 0;
  const balanceDue = booking.dueAmount !== undefined ? booking.dueAmount : (total - advance);

  const issuedDate = formatDate(booking.createdAt || new Date());
  const checkInDate = formatDate(booking.checkIn);
  const checkOutDate = formatDate(booking.checkOut);

  let roomRowsHtml = "";
  if (booking.rooms && booking.rooms.length > 0) {
    roomRowsHtml = booking.rooms.map((room: any) => {
      const qty = Number(room.quantity) || 1;
      const rate = Number(room.pricePerNight) || 0;
      const lineTotal = rate * qty * nights;
      const guests = Number(room.guests) || 2;
      const mattressCount = guests > 2 && room.roomType !== "Standard" ? guests - 2 : 0;
      const extraMattressText = mattressCount > 0 ? ` + ${mattressCount} Extra Mattress${mattressCount > 1 ? "es" : ""}` : "";

      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 9px 0; vertical-align: top;">
            <div style="font-weight: 600; color: #0f172a; font-size: 12.5px;">
              ${qty}x ${escapeHtml(room.roomType)} (${escapeHtml(room.selectedSubtype || "")})${extraMattressText}
            </div>
            <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
              Capacity: ${guests} Guests
            </div>
          </td>
          <td style="padding: 9px 0; text-align: center; color: #334155; font-size: 12.5px; vertical-align: top;">
            ${nights}
          </td>
          <td style="padding: 9px 0; text-align: right; color: #334155; font-size: 12.5px; vertical-align: top;">
            ₹${rate.toLocaleString("en-IN")}
          </td>
          <td style="padding: 9px 0; text-align: right; font-weight: 600; color: #0f172a; font-size: 12.5px; vertical-align: top;">
            ₹${lineTotal.toLocaleString("en-IN")}
          </td>
        </tr>
      `;
    }).join("");
  } else {
    const rate = Math.round((Number(booking.totalAmount) || 0) / nights);
    roomRowsHtml = `
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 9px 0; font-weight: 600; color: #0f172a; font-size: 12.5px;">
          ${escapeHtml(booking.roomType || "Room")} (${escapeHtml(booking.selectedSubtype || "")})
        </td>
        <td style="padding: 9px 0; text-align: center; color: #334155; font-size: 12.5px;">
          ${nights}
        </td>
        <td style="padding: 9px 0; text-align: right; color: #334155; font-size: 12.5px;">
          ₹${rate.toLocaleString("en-IN")}
        </td>
        <td style="padding: 9px 0; text-align: right; font-weight: 600; color: #0f172a; font-size: 12.5px;">
          ₹${(Number(booking.totalAmount) || 0).toLocaleString("en-IN")}
        </td>
      </tr>
    `;
  }

  return `
    <div style="width: 720px; background: #ffffff; color: #0f172a; padding: 36px 42px; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; margin: 0 auto; text-align: left;">
      <!-- Header -->
      <div style="text-align: center; padding-bottom: 14px; border-bottom: 1px solid #e2e8f0;">
        <img src="${HOTEL_LOGO_BASE64}" alt="Hotel Devang Logo" style="height: 48px; width: 48px; object-fit: contain; margin: 0 auto 6px; display: block;" />
        <span style="font-family: 'Georgia', serif; font-size: 22px; font-weight: 800; color: #880000; letter-spacing: 1.5px; display: block;">HOTEL DEVANG</span>
        <span style="font-family: monospace; font-size: 10px; color: #64748b; font-weight: 600; display: block; margin-top: 3px;">GSTIN: 24AADFH4542D2ZU</span>
        <span style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 600; letter-spacing: 0.5px; display: block; margin-top: 3px;">OPP CIRCUIT HOUSE, HOSPITAL RD, DWARKA, GUJARAT 361335</span>
        <span style="font-family: monospace; font-size: 11px; color: #64748b; display: block; margin-top: 3px;">Ph: +91 98244 02132</span>

        <div style="border-top: 2px solid rgba(136,0,0,0.25); border-bottom: 2px solid rgba(136,0,0,0.25); padding: 6px 0; margin-top: 12px; background: #fff8f8;">
          <span style="font-family: 'Georgia', serif; font-size: 13px; font-weight: 800; color: #880000; letter-spacing: 1.5px; text-transform: uppercase; display: block;">PROVISIONAL BILL</span>
        </div>
      </div>

      <!-- Booking Metadata -->
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding: 14px 0; font-size: 11.5px;">
        <div style="line-height: 1.75;">
          <div><span style="color: #64748b;">Invoice Number:</span> <strong style="font-family: monospace; font-size: 12px; color: #0f172a; margin-left: 4px;">${escapeHtml(booking.bookingId || "N/A")}</strong></div>
          <div><span style="color: #64748b;">Guest Name:</span> <strong style="color: #0f172a; margin-left: 4px;">${escapeHtml(booking.guestName || "Guest")}</strong></div>
          <div><span style="color: #64748b;">Contact:</span> <strong style="color: #0f172a; margin-left: 4px;">${escapeHtml(booking.phone || "N/A")}</strong></div>
        </div>
        <div style="text-align: right; line-height: 1.75;">
          <div><span style="color: #64748b;">Date Issued:</span> <strong style="color: #0f172a; margin-left: 4px;">${issuedDate}</strong></div>
          <div><span style="color: #64748b;">Check-In:</span> <strong style="color: #0f172a; margin-left: 4px;">${checkInDate}</strong></div>
          <div><span style="color: #64748b;">Check-Out:</span> <strong style="color: #0f172a; margin-left: 4px;">${checkOutDate}</strong></div>
        </div>
      </div>

      <!-- Billing Summary Table -->
      <div style="margin-top: 18px;">
        <span style="font-size: 11px; font-weight: 800; color: #880000; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 10px;">BILLING SUMMARY</span>

        <table style="width: 100%; border-collapse: collapse; font-size: 11.5px;">
          <thead>
            <tr style="border-bottom: 1.5px solid #cbd5e1; color: #64748b; font-weight: 700; text-align: left;">
              <th style="padding-bottom: 7px;">Description</th>
              <th style="padding-bottom: 7px; text-align: center;">Nights</th>
              <th style="padding-bottom: 7px; text-align: right;">Rate</th>
              <th style="padding-bottom: 7px; text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${roomRowsHtml}
          </tbody>
        </table>
      </div>

      <!-- Totals -->
      <div style="border-top: 1.5px solid #e2e8f0; padding-top: 12px; margin-top: 12px; font-size: 12px; line-height: 1.75;">
        <div style="display: flex; justify-content: space-between; color: #334155;">
          <span>Room Tariff Subtotal:</span>
          <span style="font-weight: 600; color: #0f172a;">₹${subtotal.toLocaleString("en-IN")}</span>
        </div>
        <div style="display: flex; justify-content: space-between; color: #334155; border-bottom: 1px solid #f1f5f9; padding-bottom: 5px;">
          <span>Mandatory GST (5%):</span>
          <span style="font-weight: 600; color: #0f172a;">₹${gst.toLocaleString("en-IN")}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-weight: 700; color: #0f172a; margin-top: 4px;">
          <span>Total Staying Charges (incl. GST):</span>
          <span style="font-weight: 800;">₹${total.toLocaleString("en-IN")}</span>
        </div>
        <div style="display: flex; justify-content: space-between; color: #16a34a; font-weight: 600; margin-top: 2px;">
          <span>Advance Received Online (Razorpay):</span>
          <span>- ₹${advance.toLocaleString("en-IN")}</span>
        </div>
        <div style="border-top: 2.5px double #880000; padding-top: 8px; margin-top: 8px; display: flex; justify-content: space-between; font-family: 'Georgia', serif; font-size: 14px; font-weight: 800; color: #880000;">
          <span>BALANCE DUE AT CHECK-IN:</span>
          <span>₹${balanceDue.toLocaleString("en-IN")}</span>
        </div>
      </div>

      <!-- Timings & Policies -->
      <div style="border-top: 1px dashed #cbd5e1; padding-top: 10px; margin-top: 12px; font-size: 10.5px; color: #475569; line-height: 1.55;">
        <div style="display: flex; justify-content: space-between;">
          <span style="font-weight: 600; color: #334155;">Check-In Time:</span>
          <strong style="color: #0f172a;">12:30 PM onwards</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 2px;">
          <span style="font-weight: 600; color: #334155;">Check-Out Time:</span>
          <strong style="color: #0f172a;">10:00 AM</strong>
        </div>
        <p style="font-size: 9.5px; color: #64748b; font-style: italic; margin: 5px 0 0 0; line-height: 1.4;">
          * Note: 24-hour stay/booking service is not available. Standard check-in and check-out timings apply strictly.
        </p>
      </div>

      <!-- Footer & Official Stamp -->
      <div style="margin-top: 20px; border-top: 1px solid #f1f5f9; padding-top: 14px; display: flex; justify-content: space-between; align-items: center; gap: 16px;">
        <div style="font-size: 9.5px; color: #64748b; max-width: 300px; line-height: 1.45;">
          * GST is compulsory for room booking purposes. This provisional receipt represents a dynamic booking confirmation. Please present this document during check-in at reception.
        </div>
        <div style="border: 2px solid #059669; border-radius: 6px; padding: 6px 12px; text-align: center; transform: rotate(-3deg); color: #059669; font-family: monospace; font-weight: 800; font-size: 9.5px; letter-spacing: 1.5px; background: rgba(5,150,105,0.03);">
          <div style="border-bottom: 1px solid rgba(5,150,105,0.3); padding-bottom: 2px; font-size: 8.5px;">HOTEL DEVANG DWARKA</div>
          <div style="font-size: 11px; margin-top: 2px; letter-spacing: 2px;">CONFIRMED</div>
        </div>
      </div>
    </div>
  `;
}

export async function loadHtml2Pdf(): Promise<any> {
  if (typeof window === "undefined") return null;
  if ((window as any).html2pdf) {
    return (window as any).html2pdf;
  }

  return new Promise((resolve, reject) => {
    const existing = document.getElementById("html2pdf-cdn-script");
    if (existing) {
      existing.addEventListener("load", () => resolve((window as any).html2pdf));
      existing.addEventListener("error", () => reject(new Error("Failed to load html2pdf library")));
      return;
    }

    const script = document.createElement("script");
    script.id = "html2pdf-cdn-script";
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    script.async = true;
    script.onload = () => {
      if ((window as any).html2pdf) {
        resolve((window as any).html2pdf);
      } else {
        reject(new Error("html2pdf library loaded but object not found on window"));
      }
    };
    script.onerror = () => reject(new Error("Network error loading html2pdf from CDN"));
    document.head.appendChild(script);
  });
}

export async function downloadBillPdf(booking: any): Promise<void> {
  if (!booking) return;

  const html2pdf = await loadHtml2Pdf();
  if (!html2pdf) {
    throw new Error("PDF generator library could not be initialized");
  }

  // Create an isolated container for clean rendering
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "720px";
  container.style.background = "#ffffff";
  container.style.color = "#0f172a";
  container.style.zIndex = "-9999";
  container.style.opacity = "1";
  container.style.visibility = "visible";
  container.innerHTML = generateBillHtml(booking);

  document.body.appendChild(container);

  try {
    const filename = `Hotel_Devang_Provisional_Bill_${booking.bookingId || "Receipt"}.pdf`;
    const opt = {
      margin: [8, 8, 8, 8], // mm
      filename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        scrollY: 0,
        scrollX: 0
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    };

    await html2pdf().set(opt).from(container).save();
  } finally {
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}
