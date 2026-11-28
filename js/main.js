(function () {
  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("main-nav");

  if (toggle && nav) {
    const setMenu = (open) => {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };

    nav.classList.add("nav-ready");
    toggle.hidden = false;
    toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") === "false"));
    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (!link || toggle.getAttribute("aria-expanded") !== "true") return;
      setMenu(false);
      const url = new URL(link.href);
      if (!url.hash || url.pathname !== window.location.pathname || url.search !== window.location.search) return;
      const target = document.getElementById(url.hash.slice(1));
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || toggle.getAttribute("aria-expanded") !== "true") return;
      setMenu(false);
      if (toggle.getClientRects().length) toggle.focus();
    });
  }

  const leadForms = document.querySelectorAll(".quote-form, .photo-quote-form");
  const service = document.getElementById("pq-service");
  if (service && new URLSearchParams(window.location.search).get("service") === "commercial") {
    service.value = "Commercial Junk Removal";
  }

  const track = (name, parameters = {}) => {
    if (typeof window.gtag !== "function") return false;
    window.gtag("event", name, {
      page_location: window.location.origin + window.location.pathname,
      page_path: window.location.pathname,
      ...parameters,
    });
    return true;
  };

  document.addEventListener("click", (event) => {
    const href = event.target.closest("a")?.getAttribute("href");
    if (href?.startsWith("tel:")) track("click_to_call");
    if (href?.startsWith("sms:")) track("click_to_text");
  });

  leadForms.forEach((form) => {
    const form_type = form.classList.contains("photo-quote-form") ? "photo_quote" : "quick_quote";
    const trackStart = () => {
      if (track("quote_form_start", { form_type })) form.removeEventListener("focusin", trackStart);
    };
    form.addEventListener("focusin", trackStart);
  });
})();
