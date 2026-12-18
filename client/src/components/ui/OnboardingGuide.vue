<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from "vue";

const KEY = "cb-onboarding-done";
const visible = ref(false);
const step = ref(0);

const steps = [
  {
    target: null,
    title: "Welcome to CampusBite!",
    body: "Let us show you around. This quick tour covers the essentials in about 30 seconds.",
    icon: "👋",
    pos: "center",
  },
  {
    target: "[data-tour='hero-search']",
    fallback: "[data-tour='search']",
    title: "Search for Food",
    body: "Looking for something specific? Type any dish — chapati, juice, burgers — and find it across all campus shops.",
    icon: "🔍",
    pos: "below",
  },
  {
    target: "[data-tour='basket']",
    title: "Your Basket",
    body: "Items you add go here. When you're ready, hit checkout to pick a time and pay with MoMo, Airtel Money, or cash.",
    icon: "🛒",
    pos: "below-end",
  },
  {
    target: "[data-tour='shops']",
    title: "Browse Shops",
    body: "All the food vendors on campus appear here. Filter by cuisine, sort by rating, or see who's open right now.",
    icon: "🏪",
    pos: "below",
  },
  {
    target: "[data-tour='how-steps']",
    title: "Three Easy Steps",
    body: "Pick a shop → choose a pickup time → collect with your code. That's it. No queueing between lectures.",
    icon: "📱",
    pos: "below",
    optional: true,
  },
  {
    target: "[data-tour='account']",
    title: "Your Account",
    body: "Sign up to place orders, track them live, save your favourite shops, and earn a 5% discount for pickups!",
    icon: "👤",
    pos: "below-end",
    optional: true,
  },
  {
    target: null,
    title: "You're all set!",
    body: "Start browsing the shops below, or search for your favourite dish. Enjoy your meals!",
    icon: "🎉",
    pos: "center",
  },
];

const current = computed(() => steps[step.value]);
const isFirst = computed(() => step.value === 0);
const isLast = computed(() => step.value === steps.length - 1);
const progress = computed(() => ((step.value + 1) / steps.length) * 100);

const hlRect = ref(null);
const tipPos = ref({ top: 0, left: 0 });
const viewH = ref(768);

function positionTip(targetRect, pos) {
  const gap = 14;
  const tw = 340;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let top = 0;
  let left = 0;

  if (pos === "below" || pos === "below-end") {
    top = targetRect.bottom + gap;
    left = pos === "below-end" ? Math.max(12, targetRect.right - tw) : Math.max(12, targetRect.left);
  }

  if (left + tw > vw - 12) left = vw - tw - 12;
  if (left < 12) left = 12;

  return { top, left, pos };
}

function findTarget(s) {
  for (const sel of [s.target, s.fallback].filter(Boolean)) {
    const el = document.querySelector(sel);
    if (el && el.offsetParent !== null) return el;
  }
  return null;
}

function measure() {
  const s = current.value;
  if (!s.target || s.pos === "center") {
    hlRect.value = null;
    tipPos.value = null;
    return;
  }

  const el = findTarget(s);
  if (!el) {
    if (s.optional) {
      // Skip this step automatically
      if (step.value < steps.length - 1) { step.value++; measure(); }
      else finish();
      return;
    }
    hlRect.value = null;
    tipPos.value = null;
    return;
  }

  el.scrollIntoView({ behavior: "smooth", block: "center" });

  setTimeout(() => {
    viewH.value = window.innerHeight;
    const r = el.getBoundingClientRect();
    const pad = 8;
    hlRect.value = {
      top: r.top - pad,
      left: r.left - pad,
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    };
    tipPos.value = positionTip(r, s.pos);
  }, 400);
}

function goTo(n) {
  step.value = n;
  measure();
}
function next() {
  isLast.value ? finish() : goTo(step.value + 1);
}
function prev() {
  step.value > 0 && goTo(step.value - 1);
}
function finish() {
  visible.value = false;
  try { localStorage.setItem(KEY, "1"); } catch { /* ok */ }
}

function start() {
  step.value = 0;
  visible.value = true;
  nextTick(measure);
}

function onKey(e) {
  if (!visible.value) return;
  if (e.key === "Escape") finish();
  else if (e.key === "ArrowRight" || e.key === "Enter") next();
  else if (e.key === "ArrowLeft") prev();
}

onMounted(() => {
  window.addEventListener("keydown", onKey);
  try {
    if (!localStorage.getItem(KEY)) setTimeout(start, 800);
  } catch { /* ok */ }
});
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

defineExpose({ start });
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="fixed inset-0 z-[100]">
        <!-- Overlay — either a simple backdrop or a cutout highlight -->
        <svg class="absolute inset-0 h-full w-full" style="pointer-events: none">
          <defs>
            <mask id="tour-mask">
              <rect width="100%" height="100%" fill="white" />
              <rect
                v-if="hlRect"
                :x="hlRect.left" :y="hlRect.top"
                :width="hlRect.width" :height="hlRect.height"
                rx="12" fill="black"
              />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="rgba(0,0,0,0.6)" mask="url(#tour-mask)" />
        </svg>

        <!-- Click catcher on the dark overlay -->
        <div class="absolute inset-0" @click="finish" />

        <!-- Highlight border ring (fixed positioning) -->
        <div
          v-if="hlRect"
          class="pointer-events-none fixed rounded-xl border-[3px] border-white/80 transition-all duration-500"
          :style="{
            top: hlRect.top + 'px',
            left: hlRect.left + 'px',
            width: hlRect.width + 'px',
            height: hlRect.height + 'px',
          }"
        />

        <!-- Tooltip card -->
        <div
          :key="step"
          class="fixed z-[102] w-[340px] max-w-[90vw] rounded-2xl bg-card p-6 shadow-2xl"
          :class="current.pos === 'center' ? 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2' : ''"
          :style="tipPos && current.pos !== 'center' ? {
            top: tipPos.top + 'px',
            left: tipPos.left + 'px',
          } : {}"
          style="animation: tour-pop .25s ease-out"
        >
          <!-- Progress bar -->
          <div class="mb-4 h-1 overflow-hidden rounded-full bg-line">
            <div class="h-full rounded-full bg-forest transition-all duration-300" :style="{ width: progress + '%' }" />
          </div>

          <div class="text-center">
            <span class="text-3xl">{{ current.icon }}</span>
            <h3 class="display mt-2 text-lg font-semibold">{{ current.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-ink-2">{{ current.body }}</p>
          </div>

          <div class="mt-5 flex items-center justify-between gap-3">
            <button v-if="!isFirst" class="btn btn-ghost btn-sm" @click="prev">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
              Back
            </button>
            <button v-else class="btn btn-ghost btn-sm text-muted" @click="finish">Skip tour</button>

            <div class="flex gap-1">
              <span
                v-for="(_, i) in steps"
                :key="i"
                class="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                :class="i === step ? 'w-4 bg-forest' : i < step ? 'w-1.5 bg-forest/40' : 'w-1.5 bg-line-2'"
                @click="goTo(i)"
              />
            </div>

            <button class="btn btn-primary btn-sm" @click="next">
              {{ isLast ? 'Get started' : 'Next' }}
              <svg v-if="!isLast" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
            </button>
          </div>

          <p class="mt-3 text-center text-[0.65rem] text-muted">{{ step + 1 }} of {{ steps.length }} · Arrow keys or Esc to skip</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
@keyframes tour-pop {
  from { opacity: 0; transform: scale(0.92); }
  to { opacity: 1; transform: scale(1); }
}
</style>
