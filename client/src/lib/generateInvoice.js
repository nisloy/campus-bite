import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const PRIMARY = [86, 105, 126]; // #56697E
const LIGHT_BG = [245, 247, 249];
const WHITE = [255, 255, 255];
const DARK = [30, 32, 36];
const GREEN = [34, 120, 74];
const MUTED = [120, 125, 134];

export function generateInvoice(order, { signedBy = "" } = {}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentW = w - margin * 2;
  let y = margin;

  // ─── Header band ───
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, w, 42, "F");

  doc.setTextColor(...WHITE);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("CampusBite", margin, 18);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Pre-order food on the UR-CST campus", margin, 25);

  doc.setFontSize(24);
  doc.setFont("helvetica", "bold");
  doc.text("INVOICE", w - margin, 18, { align: "right" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`#${order.code}`, w - margin, 26, { align: "right" });

  const paid = order.payment_status === "PAID";
  if (paid) {
    doc.setFillColor(...GREEN);
    doc.roundedRect(w - margin - 22, 30, 22, 8, 2, 2, "F");
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...WHITE);
    doc.text("PAID", w - margin - 11, 35.3, { align: "center" });
  }

  y = 52;

  // ─── Invoice metadata ───
  doc.setTextColor(...DARK);
  doc.setFontSize(9);

  const orderDate = new Date(order.created_at);
  const fmtDate = (d) =>
    d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  const metaLeft = [
    ["Invoice No:", order.code],
    ["Date:", fmtDate(orderDate)],
    ["Payment:", paymentLabel(order.payment_method)],
    ["Delivery:", order.delivery_method === "DELIVERY" ? "Delivery" : "Pickup"],
  ];
  const metaRight = [
    ["Order Status:", statusLabel(order.status)],
    ["Pickup Time:", formatTime(order.pickup_time)],
  ];
  if (order.delivery_method === "DELIVERY" && order.delivery_address) {
    metaRight.push(["Deliver To:", order.delivery_address]);
  }

  drawMeta(doc, metaLeft, margin, y, 9);
  drawMeta(doc, metaRight, w / 2 + 5, y, 9);

  y += Math.max(metaLeft.length, metaRight.length) * 6 + 8;

  // ─── Bill To / Bill From ───
  doc.setFillColor(...LIGHT_BG);
  doc.roundedRect(margin, y, contentW / 2 - 3, 30, 3, 3, "F");
  doc.roundedRect(margin + contentW / 2 + 3, y, contentW / 2 - 3, 30, 3, 3, "F");

  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "bold");
  doc.text("BILL TO", margin + 5, y + 6);
  doc.text("FROM", margin + contentW / 2 + 8, y + 6);

  doc.setTextColor(...DARK);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(order.student?.name || "Customer", margin + 5, y + 13);
  doc.text(order.vendor?.shop_name || "Vendor", margin + contentW / 2 + 8, y + 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  if (order.student?.email) doc.text(order.student.email, margin + 5, y + 19);
  if (order.student?.phone) doc.text(order.student.phone, margin + 5, y + 24);

  doc.text(order.vendor?.location || "", margin + contentW / 2 + 8, y + 19);
  if (order.vendor?.phone) doc.text(order.vendor.phone, margin + contentW / 2 + 8, y + 24);

  y += 38;

  // ─── Items table ───
  const items = (order.items || []).map((it, idx) => [
    idx + 1,
    it.menu_item?.name || "Item",
    it.quantity,
    fmtRwf(it.menu_item?.price || 0),
    fmtRwf(it.subtotal),
  ]);

  const tableResult = autoTable(doc, {
    startY: y,
    head: [["#", "Item", "Qty", "Unit Price", "Amount"]],
    body: items,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3.5, lineColor: [220, 222, 226], lineWidth: 0.2 },
    headStyles: {
      fillColor: PRIMARY,
      textColor: WHITE,
      fontStyle: "bold",
      halign: "left",
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      2: { cellWidth: 15, halign: "center" },
      3: { cellWidth: 30, halign: "right" },
      4: { cellWidth: 30, halign: "right" },
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
  });

  y = (tableResult?.finalY ?? doc.lastAutoTable?.finalY ?? y + 30) + 6;

  // ─── Totals ───
  const totalsX = w - margin - 72;
  const valX = w - margin;

  const totals = [
    ["Subtotal", fmtRwf(order.subtotal)],
  ];
  if (order.discount) totals.push(["Discount", `−${fmtRwf(order.discount)}`]);
  if (order.delivery_fee) totals.push(["Delivery Fee", fmtRwf(order.delivery_fee)]);
  totals.push(["Service Fee", "Free"]);

  doc.setFontSize(9);
  for (const [label, val] of totals) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(label, totalsX, y);
    doc.setTextColor(...DARK);
    doc.text(val, valX, y, { align: "right" });
    y += 5.5;
  }

  y += 1;
  doc.setDrawColor(...PRIMARY);
  doc.setLineWidth(0.5);
  doc.line(totalsX, y, valX, y);
  y += 6;

  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PRIMARY);
  doc.text("TOTAL", totalsX, y);
  doc.text(fmtRwf(order.total_amount), valX, y, { align: "right" });

  y += 14;

  // ─── Notes ───
  if (order.note) {
    doc.setFillColor(...LIGHT_BG);
    doc.roundedRect(margin, y, contentW, 14, 2, 2, "F");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "bold");
    doc.text("ORDER NOTE", margin + 4, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...DARK);
    doc.text(order.note, margin + 4, y + 10, { maxWidth: contentW - 8 });
    y += 18;
  }

  // ─── Signature section ───
  y = Math.max(y + 8, 210);
  if (y > 250) {
    doc.addPage();
    y = margin;
  }

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text("Authorised Signatures", margin, y);
  y += 8;

  const sigWidth = (contentW - 20) / 3;

  const signatories = [
    { role: "Prepared by", name: order.vendor?.shop_name || "Vendor" },
    { role: "Received by", name: order.student?.name || "Customer" },
    { role: "Authorised by", name: signedBy || "CampusBite Admin" },
  ];

  for (let i = 0; i < signatories.length; i++) {
    const sx = margin + i * (sigWidth + 10);

    doc.setDrawColor(...MUTED);
    doc.setLineWidth(0.3);
    doc.line(sx, y + 18, sx + sigWidth, y + 18);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...DARK);
    doc.text(signatories[i].name, sx, y + 24);

    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(signatories[i].role, sx, y + 29);

    doc.setFontSize(7);
    doc.text("Date: _______________", sx, y + 34);
  }

  y += 42;

  // ─── Footer ───
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFillColor(...LIGHT_BG);
  doc.rect(0, pageH - 20, w, 20, "F");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "normal");
  doc.text(
    "CampusBite · Academic prototype by Group 5, UR-CST · This invoice was generated automatically",
    w / 2, pageH - 12, { align: "center" },
  );
  doc.text(
    `Generated on ${fmtDate(new Date())} · Invoice ${order.code}`,
    w / 2, pageH - 7, { align: "center" },
  );

  return doc;
}

function drawMeta(doc, pairs, x, y, fontSize) {
  doc.setFontSize(fontSize);
  for (const [label, value] of pairs) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...MUTED);
    doc.text(label, x, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...DARK);
    const labelW = doc.getTextWidth(label) + 2;
    doc.text(String(value || "—"), x + labelW, y);
    y += 6;
  }
}

function fmtRwf(n) {
  return new Intl.NumberFormat("en-RW").format(Math.round(n || 0)) + " RWF";
}

function formatTime(d) {
  if (!d) return "—";
  return new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function statusLabel(s) {
  const map = {
    SUBMITTED: "Submitted",
    ACCEPTED: "Accepted",
    PREPARING: "Preparing",
    READY: "Ready",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return map[s] || s;
}

function paymentLabel(m) {
  const map = { MOMO: "MTN MoMo", AIRTEL: "Airtel Money", CASH: "Cash on pickup" };
  return map[m] || m;
}
