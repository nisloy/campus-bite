import { onMounted, onBeforeUnmount, watch, nextTick } from "vue";

export function useScrollReveal(containerRef, selector = ".reveal") {
  let observer;
  let mutObs;

  function observeNew() {
    const el = containerRef.value?.$el || containerRef.value;
    if (!el || !observer) return;
    for (const child of el.querySelectorAll(selector)) {
      if (!child.classList.contains("revealed")) {
        observer.observe(child);
      }
    }
  }

  onMounted(() => {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" },
    );

    observeNew();

    const el = containerRef.value?.$el || containerRef.value;
    if (el) {
      mutObs = new MutationObserver(() => nextTick(observeNew));
      mutObs.observe(el, { childList: true, subtree: true });
    }
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    mutObs?.disconnect();
  });
}
