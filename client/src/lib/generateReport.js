import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const BRAND = { name: "CampusBite", tagline: "UR-CST Campus, Nyarugenge" };
const COLORS = { primary: [86, 105, 126], dark: [47, 47, 47], muted: [106, 106, 106], line: [203, 203, 203], bg: [255, 255, 243] };

function fmtRwf(n) { return `${(n || 0).toLocaleString()} RWF`; }
function fmtDate(d) { return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }
function fmtTime(d) { return new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }

function addHeader(doc, title, subtitle, options = {}) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, w, 42, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(BRAND.name, 14, 18);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(BRAND.tagline, 14, 26);

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, 38);

  if (subtitle) {
    doc.setTextColor(...COLORS.muted);
    doc.setFontSize(9);
    doc.text(subtitle, w - 14, 38, { align: "right" });
  }

  doc.setTextColor(...COLORS.dark);
  return 50;
}

function addFooter(doc) {
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...COLORS.line);
    doc.line(14, h - 16, w - 14, h - 16);
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.text(`${BRAND.name} · Generated ${new Date().toLocaleString("en-GB")}`, 14, h - 10);
    doc.text(`Page ${i} of ${pages}`, w - 14, h - 10, { align: "right" });
  }
}

function addSummaryCards(doc, cards, y) {
  const w = doc.internal.pageSize.getWidth();
  const cardW = (w - 28 - (cards.length - 1) * 6) / cards.length;

  for (let i = 0; i < cards.length; i++) {
    const x = 14 + i * (cardW + 6);
    doc.setFillColor(245, 245, 235);
    doc.roundedRect(x, y, cardW, 28, 3, 3, "F");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(cards[i].label, x + 6, y + 10);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...COLORS.dark);
    doc.text(String(cards[i].value), x + 6, y + 22);
    doc.setFont("helvetica", "normal");
  }

  return y + 36;
}

export function generateStudentReport(orders, config) {
  const {
    title = "My Orders Report",
    dateRange = null,
    includeColumns = ["code", "vendor", "date", "items", "delivery", "status", "payment", "total"],
    groupBy = "none",
    orientation = "landscape",
    showSummary = true,
    showChartData = true,
    filterStatus = null,
    filterVendor = null,
    filterPayment = null,
    filterDelivery = null,
  } = config;

  let filtered = [...orders];
  if (filterStatus) filtered = filtered.filter((o) => o.status === filterStatus);
  if (filterVendor) filtered = filtered.filter((o) => o.vendor?.shop_name === filterVendor);
  if (filterPayment) filtered = filtered.filter((o) => o.payment_method === filterPayment);
  if (filterDelivery) filtered = filtered.filter((o) => (o.delivery_method || "PICKUP") === filterDelivery);
  if (dateRange?.from) filtered = filtered.filter((o) => new Date(o.created_at) >= new Date(dateRange.from));
  if (dateRange?.to) filtered = filtered.filter((o) => new Date(o.created_at) <= new Date(dateRange.to + "T23:59:59"));

  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  const sub = dateRange?.from ? `${fmtDate(dateRange.from)} – ${fmtDate(dateRange.to || new Date())}` : `All time · ${filtered.length} orders`;
  let y = addHeader(doc, title, sub);

  if (showSummary) {
    const completed = filtered.filter((o) => o.status === "COMPLETED");
    const totalSpent = completed.reduce((s, o) => s + o.total_amount, 0);
    const totalDiscount = filtered.reduce((s, o) => s + (o.discount || 0), 0);
    const avgOrder = completed.length ? Math.round(totalSpent / completed.length) : 0;
    const deliveries = filtered.filter((o) => o.delivery_method === "DELIVERY").length;

    y = addSummaryCards(doc, [
      { label: "Total Orders", value: filtered.length },
      { label: "Total Spent", value: fmtRwf(totalSpent) },
      { label: "Avg Order", value: fmtRwf(avgOrder) },
      { label: "Saved (Discounts)", value: fmtRwf(totalDiscount) },
      { label: "Deliveries", value: deliveries },
    ], y);
  }

  if (showChartData && filtered.length > 1) {
    y += 2;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Spending by Vendor", 14, y);
    y += 4;

    const byVendor = {};
    for (const o of filtered) {
      const name = o.vendor?.shop_name || "Unknown";
      byVendor[name] = (byVendor[name] || 0) + o.total_amount;
    }
    const vendorEntries = Object.entries(byVendor).sort((a, b) => b[1] - a[1]);
    const maxVal = vendorEntries[0]?.[1] || 1;
    const barW = (doc.internal.pageSize.getWidth() - 28) * 0.6;

    for (const [name, val] of vendorEntries.slice(0, 8)) {
      doc.setFontSize(7);
      doc.setTextColor(...COLORS.dark);
      doc.text(name, 14, y + 3);
      const w = (val / maxVal) * barW;
      doc.setFillColor(...COLORS.primary);
      doc.roundedRect(60, y - 1, w, 5, 1, 1, "F");
      doc.setTextColor(...COLORS.muted);
      doc.text(fmtRwf(val), 62 + w, y + 3);
      y += 8;
    }
    y += 4;
  }

  const colMap = {
    code: { header: "Code", dataKey: "code" },
    vendor: { header: "Vendor", dataKey: "vendor" },
    date: { header: "Date", dataKey: "date" },
    items: { header: "Items", dataKey: "items" },
    delivery: { header: "Delivery", dataKey: "delivery" },
    status: { header: "Status", dataKey: "status" },
    payment: { header: "Payment", dataKey: "payment" },
    total: { header: "Total", dataKey: "total" },
    discount: { header: "Discount", dataKey: "discount" },
    note: { header: "Note", dataKey: "note" },
    pickup: { header: "Pickup Time", dataKey: "pickup" },
    rating: { header: "Review", dataKey: "rating" },
  };

  const columns = includeColumns.filter((c) => colMap[c]).map((c) => colMap[c]);

  const mapRow = (o) => ({
    code: o.code,
    vendor: o.vendor?.shop_name || "",
    date: fmtDate(o.created_at),
    items: o.items?.map((i) => `${i.quantity}× ${i.menu_item?.name || "?"}`).join(", ") || "",
    delivery: (o.delivery_method || "PICKUP") + (o.delivery_address ? ` (${o.delivery_address})` : ""),
    status: o.status,
    payment: `${o.payment_method}${o.payment_status === "PAID" ? " ✓" : ""}`,
    total: fmtRwf(o.total_amount),
    discount: o.discount ? fmtRwf(o.discount) : "—",
    note: o.note || "—",
    pickup: fmtTime(o.pickup_time),
    rating: o.review ? `${o.review.rating}/5` : "—",
  });

  const makeTable = (rows, startY) => {
    autoTable(doc, {
      startY,
      head: [columns.map((c) => c.header)],
      body: rows.map((r) => columns.map((c) => r[c.dataKey])),
      styles: { fontSize: 7, cellPadding: 2.5, textColor: COLORS.dark, lineColor: COLORS.line },
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 250, 240] },
      margin: { left: 14, right: 14 },
      didDrawPage: () => {},
    });
  };

  if (groupBy === "vendor") {
    const groups = {};
    for (const o of filtered) {
      const key = o.vendor?.shop_name || "Unknown";
      (groups[key] ||= []).push(o);
    }
    for (const [name, group] of Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]))) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...COLORS.dark);
      doc.text(name, 14, y);
      const groupTotal = group.reduce((s, o) => s + o.total_amount, 0);
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.muted);
      doc.text(`${group.length} orders · ${fmtRwf(groupTotal)}`, 14 + doc.getTextWidth(name + "  "), y);
      y += 3;
      makeTable(group.map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else if (groupBy === "status") {
    const statusOrder = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "COMPLETED", "CANCELLED"];
    const groups = {};
    for (const o of filtered) (groups[o.status] ||= []).push(o);
    for (const st of statusOrder) {
      if (!groups[st]) continue;
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...COLORS.dark);
      doc.text(st, 14, y);
      y += 3;
      makeTable(groups[st].map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else if (groupBy === "date") {
    const groups = {};
    for (const o of filtered) {
      const key = fmtDate(o.created_at);
      (groups[key] ||= []).push(o);
    }
    for (const [date, group] of Object.entries(groups)) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...COLORS.dark);
      doc.text(date, 14, y);
      y += 3;
      makeTable(group.map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else {
    makeTable(filtered.map(mapRow), y);
  }

  addFooter(doc);
  return doc;
}

export function generateVendorReport(orders, shopName, config) {
  const {
    title = "Sales Report",
    dateRange = null,
    includeColumns = ["code", "customer", "date", "items", "delivery", "status", "payment", "total"],
    groupBy = "none",
    orientation = "landscape",
    showSummary = true,
    showChartData = true,
    filterStatus = null,
    filterPayment = null,
    filterDelivery = null,
  } = config;

  let filtered = [...orders];
  if (filterStatus) filtered = filtered.filter((o) => o.status === filterStatus);
  if (filterPayment) filtered = filtered.filter((o) => o.payment_method === filterPayment);
  if (filterDelivery) filtered = filtered.filter((o) => (o.delivery_method || "PICKUP") === filterDelivery);
  if (dateRange?.from) filtered = filtered.filter((o) => new Date(o.created_at) >= new Date(dateRange.from));
  if (dateRange?.to) filtered = filtered.filter((o) => new Date(o.created_at) <= new Date(dateRange.to + "T23:59:59"));

  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  const sub = dateRange?.from ? `${fmtDate(dateRange.from)} – ${fmtDate(dateRange.to || new Date())}` : `All time · ${filtered.length} orders`;
  let y = addHeader(doc, `${shopName} — ${title}`, sub);

  if (showSummary) {
    const completed = filtered.filter((o) => o.status === "COMPLETED");
    const cancelled = filtered.filter((o) => o.status === "CANCELLED");
    const revenue = completed.reduce((s, o) => s + o.total_amount, 0);
    const totalDiscount = completed.reduce((s, o) => s + (o.discount || 0), 0);
    const avgOrder = completed.length ? Math.round(revenue / completed.length) : 0;
    const deliveries = filtered.filter((o) => o.delivery_method === "DELIVERY").length;
    const avgRating = completed.filter((o) => o.review).reduce((s, o) => s + o.review.rating, 0) / (completed.filter((o) => o.review).length || 1);

    y = addSummaryCards(doc, [
      { label: "Revenue", value: fmtRwf(revenue) },
      { label: "Completed", value: completed.length },
      { label: "Cancelled", value: cancelled.length },
      { label: "Avg Order", value: fmtRwf(avgOrder) },
      { label: "Deliveries", value: deliveries },
    ], y);

    y = addSummaryCards(doc, [
      { label: "Discounts Given", value: fmtRwf(totalDiscount) },
      { label: "Avg Rating", value: avgRating ? avgRating.toFixed(1) + "/5" : "N/A" },
      { label: "Total Orders", value: filtered.length },
    ], y);
  }

  if (showChartData && filtered.length > 1) {
    y += 2;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Revenue by Day", 14, y);
    y += 4;

    const byDay = {};
    for (const o of filtered.filter((o) => o.status === "COMPLETED")) {
      const key = fmtDate(o.created_at);
      byDay[key] = (byDay[key] || 0) + o.total_amount;
    }
    const dayEntries = Object.entries(byDay).slice(-10);
    const maxVal = Math.max(...dayEntries.map(([, v]) => v), 1);
    const barW = (doc.internal.pageSize.getWidth() - 28) * 0.55;

    for (const [day, val] of dayEntries) {
      doc.setFontSize(7);
      doc.setTextColor(...COLORS.dark);
      doc.text(day, 14, y + 3);
      const w = (val / maxVal) * barW;
      doc.setFillColor(...COLORS.primary);
      doc.roundedRect(55, y - 1, w, 5, 1, 1, "F");
      doc.setTextColor(...COLORS.muted);
      doc.text(fmtRwf(val), 57 + w, y + 3);
      y += 8;
    }

    y += 2;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...COLORS.dark);
    doc.text("Top Items Sold", 14, y);
    y += 4;

    const itemCount = {};
    for (const o of filtered.filter((o) => o.status === "COMPLETED")) {
      for (const i of o.items || []) {
        const name = i.menu_item?.name || "?";
        itemCount[name] = (itemCount[name] || 0) + i.quantity;
      }
    }
    const topItems = Object.entries(itemCount).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const maxItem = topItems[0]?.[1] || 1;

    for (const [name, qty] of topItems) {
      doc.setFontSize(7);
      doc.setTextColor(...COLORS.dark);
      doc.text(name, 14, y + 3);
      const w = (qty / maxItem) * barW;
      doc.setFillColor(109, 129, 150);
      doc.roundedRect(55, y - 1, w, 5, 1, 1, "F");
      doc.setTextColor(...COLORS.muted);
      doc.text(`${qty} sold`, 57 + w, y + 3);
      y += 8;
    }
    y += 4;
  }

  const colMap = {
    code: { header: "Code", dataKey: "code" },
    customer: { header: "Customer", dataKey: "customer" },
    date: { header: "Date", dataKey: "date" },
    items: { header: "Items", dataKey: "items" },
    delivery: { header: "Delivery", dataKey: "delivery" },
    status: { header: "Status", dataKey: "status" },
    payment: { header: "Payment", dataKey: "payment" },
    total: { header: "Total", dataKey: "total" },
    discount: { header: "Discount", dataKey: "discount" },
    note: { header: "Note", dataKey: "note" },
    pickup: { header: "Pickup", dataKey: "pickup" },
    rating: { header: "Review", dataKey: "rating" },
    phone: { header: "Phone", dataKey: "phone" },
  };

  const columns = includeColumns.filter((c) => colMap[c]).map((c) => colMap[c]);

  const mapRow = (o) => ({
    code: o.code,
    customer: o.student?.name || "",
    date: fmtDate(o.created_at),
    items: o.items?.map((i) => `${i.quantity}× ${i.menu_item?.name || "?"}`).join(", ") || "",
    delivery: (o.delivery_method || "PICKUP") + (o.delivery_address ? ` (${o.delivery_address})` : ""),
    status: o.status,
    payment: `${o.payment_method}${o.payment_status === "PAID" ? " ✓" : ""}`,
    total: fmtRwf(o.total_amount),
    discount: o.discount ? fmtRwf(o.discount) : "—",
    note: o.note || "—",
    pickup: fmtTime(o.pickup_time),
    rating: o.review ? `${o.review.rating}/5` : "—",
    phone: o.student?.phone || "—",
  });

  const makeTable = (rows, startY) => {
    autoTable(doc, {
      startY,
      head: [columns.map((c) => c.header)],
      body: rows.map((r) => columns.map((c) => r[c.dataKey])),
      styles: { fontSize: 7, cellPadding: 2.5, textColor: COLORS.dark, lineColor: COLORS.line },
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 250, 240] },
      margin: { left: 14, right: 14 },
    });
  };

  if (groupBy === "status") {
    const statusOrder = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "COMPLETED", "CANCELLED"];
    const groups = {};
    for (const o of filtered) (groups[o.status] ||= []).push(o);
    for (const st of statusOrder) {
      if (!groups[st]) continue;
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(st, 14, y);
      y += 3;
      makeTable(groups[st].map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else if (groupBy === "date") {
    const groups = {};
    for (const o of filtered) {
      const key = fmtDate(o.created_at);
      (groups[key] ||= []).push(o);
    }
    for (const [date, group] of Object.entries(groups)) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(date, 14, y);
      y += 3;
      makeTable(group.map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else if (groupBy === "payment") {
    const groups = {};
    for (const o of filtered) (groups[o.payment_method] ||= []).push(o);
    for (const [method, group] of Object.entries(groups)) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(method, 14, y);
      y += 3;
      makeTable(group.map(mapRow), y);
      y = doc.lastAutoTable.finalY + 10;
    }
  } else {
    makeTable(filtered.map(mapRow), y);
  }

  addFooter(doc);
  return doc;
}
