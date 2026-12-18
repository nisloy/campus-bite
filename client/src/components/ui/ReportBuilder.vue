<script setup>
import { ref, computed } from "vue";
import Modal from "./Modal.vue";

const props = defineProps({
  open: Boolean,
  mode: { type: String, default: "student" },
  orders: { type: Array, default: () => [] },
  shopName: { type: String, default: "" },
});
const emit = defineEmits(["close"]);

const generating = ref(false);

const title = ref("");
const dateFrom = ref("");
const dateTo = ref("");
const orientation = ref("landscape");
const groupBy = ref("none");
const showSummary = ref(true);
const showChartData = ref(true);
const filterStatus = ref("");
const filterVendor = ref("");
const filterPayment = ref("");
const filterDelivery = ref("");

const studentCols = [
  { id: "code", label: "Order Code", default: true },
  { id: "vendor", label: "Vendor", default: true },
  { id: "date", label: "Date", default: true },
  { id: "items", label: "Items Ordered", default: true },
  { id: "delivery", label: "Delivery Method", default: true },
  { id: "status", label: "Status", default: true },
  { id: "payment", label: "Payment", default: true },
  { id: "total", label: "Total Amount", default: true },
  { id: "discount", label: "Discount", default: false },
  { id: "note", label: "Note", default: false },
  { id: "pickup", label: "Pickup Time", default: false },
  { id: "rating", label: "Review Rating", default: false },
];

const vendorCols = [
  { id: "code", label: "Order Code", default: true },
  { id: "customer", label: "Customer", default: true },
  { id: "date", label: "Date", default: true },
  { id: "items", label: "Items Ordered", default: true },
  { id: "delivery", label: "Delivery Method", default: true },
  { id: "status", label: "Status", default: true },
  { id: "payment", label: "Payment", default: true },
  { id: "total", label: "Total Amount", default: true },
  { id: "discount", label: "Discount Given", default: false },
  { id: "note", label: "Customer Note", default: false },
  { id: "pickup", label: "Pickup Time", default: false },
  { id: "rating", label: "Review", default: false },
  { id: "phone", label: "Customer Phone", default: false },
];

const availableCols = computed(() => props.mode === "vendor" ? vendorCols : studentCols);
const selectedCols = ref(availableCols.value.filter((c) => c.default).map((c) => c.id));

const vendors = computed(() => [...new Set(props.orders.map((o) => o.vendor?.shop_name).filter(Boolean))].sort());
const statuses = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "COMPLETED", "CANCELLED"];
const payments = ["MOMO", "AIRTEL", "CASH"];

const groupOptions = computed(() => {
  const opts = [{ value: "none", label: "No grouping" }, { value: "status", label: "By status" }, { value: "date", label: "By date" }];
  if (props.mode === "student") opts.push({ value: "vendor", label: "By vendor" });
  if (props.mode === "vendor") opts.push({ value: "payment", label: "By payment method" });
  return opts;
});

function toggleCol(id) {
  const i = selectedCols.value.indexOf(id);
  if (i >= 0) selectedCols.value.splice(i, 1);
  else selectedCols.value.push(id);
}

function selectAllCols() { selectedCols.value = availableCols.value.map((c) => c.id); }
function deselectAllCols() { selectedCols.value = []; }

async function generate() {
  generating.value = true;
  try {
    const { generateStudentReport, generateVendorReport } = await import("../../lib/generateReport.js");
    const config = {
      title: title.value || (props.mode === "vendor" ? "Sales Report" : "My Orders Report"),
      dateRange: dateFrom.value ? { from: dateFrom.value, to: dateTo.value || null } : null,
      includeColumns: selectedCols.value,
      groupBy: groupBy.value,
      orientation: orientation.value,
      showSummary: showSummary.value,
      showChartData: showChartData.value,
      filterStatus: filterStatus.value || null,
      filterVendor: filterVendor.value || null,
      filterPayment: filterPayment.value || null,
      filterDelivery: filterDelivery.value || null,
    };

    const doc = props.mode === "vendor"
      ? generateVendorReport(props.orders, props.shopName, config)
      : generateStudentReport(props.orders, config);

    const filename = `${(title.value || "CampusBite-Report").replace(/\s+/g, "-")}_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(filename);
  } catch (e) {
    console.error("PDF generation failed:", e);
  } finally {
    generating.value = false;
  }
}
</script>

<template>
  <Modal :open="open" title="Generate PDF Report" width="max-w-2xl" @close="emit('close')">
    <div class="space-y-6">
      <!-- Title & Layout -->
      <section>
        <h3 class="text-sm font-semibold">Report Title &amp; Layout</h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label class="label">Report title</label>
            <input v-model="title" class="field" :placeholder="mode === 'vendor' ? 'Sales Report' : 'My Orders Report'" />
          </div>
          <div>
            <label class="label">Orientation</label>
            <div class="flex gap-2">
              <label class="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition" :class="orientation === 'landscape' ? 'border-ink ring-1 ring-ink' : 'border-line-2'">
                <input v-model="orientation" type="radio" value="landscape" class="sr-only" />
                <svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="18" height="12" rx="2" /></svg>
                Landscape
              </label>
              <label class="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition" :class="orientation === 'portrait' ? 'border-ink ring-1 ring-ink' : 'border-line-2'">
                <input v-model="orientation" type="radio" value="portrait" class="sr-only" />
                <svg width="14" height="20" viewBox="0 0 14 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="12" height="18" rx="2" /></svg>
                Portrait
              </label>
            </div>
          </div>
        </div>
      </section>

      <!-- Date Range -->
      <section>
        <h3 class="text-sm font-semibold">Date Range</h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label class="label">From</label>
            <input v-model="dateFrom" type="date" class="field" />
          </div>
          <div>
            <label class="label">To</label>
            <input v-model="dateTo" type="date" class="field" />
          </div>
        </div>
        <p class="hint">Leave empty to include all orders.</p>
      </section>

      <!-- Filters -->
      <section>
        <h3 class="text-sm font-semibold">Filters</h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label class="label">Status</label>
            <select v-model="filterStatus" class="field">
              <option value="">All statuses</option>
              <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div v-if="mode === 'student'">
            <label class="label">Vendor</label>
            <select v-model="filterVendor" class="field">
              <option value="">All vendors</option>
              <option v-for="v in vendors" :key="v" :value="v">{{ v }}</option>
            </select>
          </div>
          <div>
            <label class="label">Payment</label>
            <select v-model="filterPayment" class="field">
              <option value="">All methods</option>
              <option v-for="p in payments" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
          <div>
            <label class="label">Delivery</label>
            <select v-model="filterDelivery" class="field">
              <option value="">All methods</option>
              <option value="PICKUP">Pickup only</option>
              <option value="DELIVERY">Delivery only</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Grouping -->
      <section>
        <h3 class="text-sm font-semibold">Group By</h3>
        <div class="mt-3 flex flex-wrap gap-2">
          <label
            v-for="g in groupOptions"
            :key="g.value"
            class="chip cursor-pointer"
            :class="groupBy === g.value && 'chip-on'"
          >
            <input v-model="groupBy" type="radio" :value="g.value" class="sr-only" />
            {{ g.label }}
          </label>
        </div>
      </section>

      <!-- Columns -->
      <section>
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold">Columns to Include</h3>
          <div class="flex gap-2 text-xs">
            <button class="text-forest underline" @click="selectAllCols">Select all</button>
            <button class="text-muted underline" @click="deselectAllCols">Deselect all</button>
          </div>
        </div>
        <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label
            v-for="col in availableCols"
            :key="col.id"
            class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition"
            :class="selectedCols.includes(col.id) ? 'border-forest bg-forest-soft' : 'border-line-2 hover:border-line-3'"
          >
            <input type="checkbox" :checked="selectedCols.includes(col.id)" class="accent-forest" @change="toggleCol(col.id)" />
            {{ col.label }}
          </label>
        </div>
      </section>

      <!-- Content Options -->
      <section>
        <h3 class="text-sm font-semibold">Content Options</h3>
        <div class="mt-3 space-y-2">
          <label class="flex items-center gap-3 text-sm">
            <input v-model="showSummary" type="checkbox" class="accent-forest" />
            Include summary cards (totals, averages, counts)
          </label>
          <label class="flex items-center gap-3 text-sm">
            <input v-model="showChartData" type="checkbox" class="accent-forest" />
            Include chart visualizations (bar charts for spending/revenue)
          </label>
        </div>
      </section>
    </div>

    <template #footer>
      <span class="mr-auto text-xs text-muted">{{ orders.length }} orders available</span>
      <button class="btn btn-outline" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary" :disabled="generating || !selectedCols.length" @click="generate">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
        {{ generating ? "Generating…" : "Download PDF" }}
      </button>
    </template>
  </Modal>
</template>
