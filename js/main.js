(function () {
  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("main-nav");

  if (toggle && nav) {
    const subtoggle = nav.querySelector(".nav-subtoggle");
    const submenu = subtoggle ? document.getElementById(subtoggle.getAttribute("aria-controls")) : null;
    const setSubmenu = (open) => {
      if (!subtoggle || !submenu) return;
      submenu.hidden = !open;
      subtoggle.setAttribute("aria-expanded", String(open));
    };
    const setMenu = (open) => {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      if (!open) setSubmenu(false);
    };

    toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") === "false"));
    if (subtoggle && submenu) {
      subtoggle.addEventListener("click", () => setSubmenu(subtoggle.getAttribute("aria-expanded") === "false"));
      document.addEventListener("click", (event) => {
        if (subtoggle.getAttribute("aria-expanded") === "true" && !event.target.closest(".nav-dropdown")) {
          setSubmenu(false);
        }
      });
    }
    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (!link) return;
      setSubmenu(false);
      if (toggle.getAttribute("aria-expanded") !== "true") return;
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
      if (event.key !== "Escape") return;
      if (subtoggle && subtoggle.getAttribute("aria-expanded") === "true") {
        setSubmenu(false);
        subtoggle.focus();
        return;
      }
      if (toggle.getAttribute("aria-expanded") !== "true") return;
      setMenu(false);
      if (toggle.getClientRects().length) toggle.focus();
    });
  }

  const leadForms = document.querySelectorAll(".quote-form, .quote-detail-form");
  const requestedService = new URLSearchParams(window.location.search).get("service");

  const track = (name) => {
    try {
      window.siteAnalytics?.(name);
    } catch {
      // Keep quote and navigation behavior independent of analytics.
    }
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    const url = new URL(link.href);
    if (url.protocol === "tel:") track("click_to_call");
    else if (url.protocol === "sms:") track("click_to_text");
    else if (url.origin === window.location.origin &&
        (url.pathname === "/get-quote" || (url.pathname === "/" && url.hash === "#quote-request"))) {
      track("quote_cta_click");
    }
  });

  const descriptionHelp = {
    cleaning: "Include the property size or room count, its condition and the rooms or tasks that need cleaning.",
    commercial: "List the items, their approximate volume and any loading restrictions. Include each site or preferred work window if you need multiple pickups.",
    delivery: "Describe the items, quantity and approximate weight. Include any other stops, loading rules or old furniture to remove.",
  };

  leadForms.forEach((form) => {
    const service = form.elements.service;
    const deliveryFields = form.querySelector("[data-delivery-fields]");
    const commercialFields = form.querySelector("[data-commercial-fields]");
    const location = form.querySelector("[data-service-location]");
    const locationLabel = form.querySelector("[data-service-location-label]");
    const help = form.querySelector("[data-quote-description-help]");
    const access = form.querySelector("[data-quote-access]");
    const accessLabel = form.querySelector("[data-quote-access-label]");
    const initialHelp = help.textContent;
    const initialLocation = location.placeholder;
    const initialLocationLabel = locationLabel.textContent;
    const initialAccess = access?.placeholder;
    const initialAccessLabel = accessLabel?.textContent;

    const options = [...service.options];
    const enableDeliveryOptions = () => {
      options.forEach((option) => {
        if (option.dataset.quoteType === "delivery" && option.disabled) option.disabled = false;
      });
    };
    if (service.id === "pq-service" && requestedService) {
      enableDeliveryOptions();
      const choice = options.find((option) => option.dataset.quoteKey === requestedService);
      if (choice) service.value = choice.value;
    } else {
      setTimeout(enableDeliveryOptions, 0);
      service.addEventListener("pointerdown", enableDeliveryOptions, { once: true });
      service.addEventListener("focus", enableDeliveryOptions, { once: true });
    }

    // The initial markup already represents the standard (non-specialized) mode.
    let activeMode;
    const updateServiceFields = () => {
      const mode = service.selectedOptions[0]?.dataset.quoteType;
      if (mode === activeMode) return;
      activeMode = mode;
      const isDelivery = mode === "delivery";
      deliveryFields.hidden = deliveryFields.disabled = !isDelivery;
      commercialFields.hidden = commercialFields.disabled = mode !== "commercial";
      locationLabel.textContent = isDelivery ? "Business Pickup Address or ZIP Code (required)" : initialLocationLabel;
      location.placeholder = isDelivery ? "Store or warehouse address or ZIP code" : initialLocation;
      help.textContent = descriptionHelp[mode] || initialHelp;
      if (access && accessLabel) {
        accessLabel.textContent = isDelivery ? "Pickup and delivery access (optional)" : initialAccessLabel;
        access.placeholder = isDelivery ? "Stairs, elevator, dock, or loading access at either stop" : initialAccess;
      }
    };
    service.addEventListener("change", updateServiceFields);
    form.addEventListener("reset", () => queueMicrotask(updateServiceFields));
    window.addEventListener("pageshow", updateServiceFields);
    updateServiceFields();

    const status = form.querySelector("[data-quote-status]");
    const button = form.querySelector('button[type="submit"]');
    if (!status || !button || typeof window.fetch !== "function") return;

    let submitting = false;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submitting || !form.reportValidity()) return;

      submitting = true;
      button.disabled = true;
      status.textContent = "Sending your request…";
      try {
        const response = await fetch(form.action, {
          method: form.method,
          headers: { Accept: "application/json" },
          body: new URLSearchParams(new FormData(form)),
          signal: window.AbortSignal?.timeout?.(45000),
        });

        if (!response.ok) {
          if (response.status >= 500) throw new Error("Submission confirmation unavailable");
          status.textContent = response.status === 429
            ? "The form is temporarily busy. Please wait and try again, or text photos to (305) 928-5773."
            : "Your request could not be submitted. Check your details, or call or text (305) 928-5773 for a quote.";
          return;
        }

        const result = await response.json();
        const confirmed = result?.ok === true ||
          (typeof result?.next === "string" && result.next.trim().length > 0);
        if (!confirmed || result?.error || result?.errors?.length || result?.ok === false) {
          throw new Error("Submission confirmation unavailable");
        }
        form.reset();
        status.textContent = "We received your request and will contact you about your written quote.";
        track("generate_lead");
      } catch {
        status.textContent = "We couldn’t confirm receipt. Your details are still here. Call or text (305) 928-5773 to check before resending.";
      } finally {
        button.disabled = false;
        submitting = false;
      }
    });
  });
})();
