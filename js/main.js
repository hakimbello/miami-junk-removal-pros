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
  const requestedService = new URLSearchParams(window.location.search).get("service");

  const track = (name, parameters = {}) => {
    if (typeof window.gtag !== "function") return false;
    try {
      window.gtag("event", name, {
        page_location: window.location.origin + window.location.pathname,
        page_path: window.location.pathname,
        page_referrer: document.referrer ? new URL(document.referrer).origin : "",
        ...parameters,
      });
      return true;
    } catch {
      return false;
    }
  };

  const approvedCategories = new Set(["junk_removal", "property_cleanouts", "commercial_junk_removal", "property_cleaning", "local_delivery"]);
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    const href = link?.getAttribute("href");
    if (href?.startsWith("tel:")) track("click_to_call");
    if (href?.startsWith("sms:")) track("click_to_text");
    const category = link?.closest("[data-service-category]")?.dataset.serviceCategory;
    if (approvedCategories.has(category)) track("service_category_click", { service_category: category });
  });

  leadForms.forEach((form) => {
    const service = form.elements.service;
    const deliveryFields = form.querySelector("[data-delivery-fields]");
    if (service && deliveryFields) {
      const deliveryOptions = [...service.querySelectorAll("[data-delivery]")];
      deliveryOptions.forEach((option) => { option.disabled = false; });

      if (service.id === "pq-service") {
        const preselected = deliveryOptions.find((option) => option.dataset.quoteKey === requestedService);
        if (preselected) service.value = preselected.value;
        if (requestedService === "commercial") service.value = "Commercial Junk Removal";
      }

      const location = form.querySelector("[data-service-location]");
      const locationLabel = form.querySelector("[data-service-location-label]");
      const description = form.querySelector("[data-delivery-description]");
      const descriptionLabel = form.querySelector("[data-delivery-description-label]");
      const access = form.querySelector("[data-delivery-access]");
      const accessLabel = form.querySelector("[data-delivery-access-label]");
      const originalLocationLabel = locationLabel.textContent;
      const originalLocationPlaceholder = location.placeholder;
      const originalDescriptionLabel = descriptionLabel?.textContent;
      const originalDescriptionPlaceholder = description.placeholder;
      const originalDescriptionRequired = description.required;
      const originalAccessLabel = accessLabel?.textContent;
      const originalAccessPlaceholder = access?.placeholder;

      const updateDeliveryFields = () => {
        const delivery = service.selectedOptions[0]?.hasAttribute("data-delivery") === true;
        deliveryFields.hidden = deliveryFields.disabled = !delivery;
        locationLabel.textContent = delivery ? "Business pickup location or ZIP code" : originalLocationLabel;
        location.placeholder = delivery ? "Store or warehouse address or ZIP code" : originalLocationPlaceholder;
        description.required = delivery || originalDescriptionRequired;
        description.placeholder = delivery ? "Item, quantity, approximate weight, and any other stops" : originalDescriptionPlaceholder;
        if (descriptionLabel) descriptionLabel.textContent = delivery ? "Describe the items and any additional stops" : originalDescriptionLabel;
        if (accessLabel) accessLabel.textContent = delivery ? "Pickup and delivery access (optional)" : originalAccessLabel;
        if (access) access.placeholder = delivery ? "Stairs, elevator, dock, or loading access at either stop" : originalAccessPlaceholder;
      };

      service.addEventListener("change", updateDeliveryFields);
      form.addEventListener("reset", () => queueMicrotask(updateDeliveryFields));
      window.addEventListener("pageshow", updateDeliveryFields);
      updateDeliveryFields();
    }

    const formType = form.classList.contains("photo-quote-form") ? "photo_quote" : "quick_quote";
    const trackStart = () => {
      if (track("quote_form_start", { form_type: formType })) form.removeEventListener("focusin", trackStart);
    };
    form.addEventListener("focusin", trackStart);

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
        const fields = new FormData(form);
        const response = await fetch(form.action, {
          method: form.method,
          headers: { Accept: "application/json" },
          body: form.enctype === "multipart/form-data" ? fields : new URLSearchParams(fields),
          signal: window.AbortSignal?.timeout?.(45000),
        });

        if (!response.ok) {
          if (response.status >= 500) throw new Error("Submission confirmation unavailable");
          status.textContent = response.status === 429
            ? "The form is temporarily busy. Please wait and try again, or text us a photo."
            : "Your request was rejected. Check your details and photos, or call or text us for a quote.";
          return;
        }

        const result = await response.json();
        if (result?.error || result?.errors?.length || result?.ok === false ||
            (result?.ok !== true && typeof result?.next !== "string")) {
          throw new Error("Submission confirmation unavailable");
        }
        form.reset();
        status.textContent = "We received your request and will contact you about your quote.";
        track("generate_lead", { form_type: formType });
      } catch {
        status.textContent = "We couldn’t confirm receipt. Your details are still here. Call or text us to check before resending.";
      } finally {
        button.disabled = false;
        submitting = false;
      }
    });
  });
})();
