(function () {
  const dataLayer = window.dataLayer = window.dataLayer || [];
  const disableKey = "ga-disable-G-J8TXKXYSYE";
  const preferenceKey = "site-analytics-preference";
  const canonical = new URL(document.querySelector('link[rel="canonical"]').href);
  const page = {
    page_location: canonical.origin + canonical.pathname,
    page_path: canonical.pathname,
    page_referrer: "",
  };
  const formTypes = new Set(["quick_quote", "photo_quote"]);
  const serviceCategories = new Set(["junk_removal", "property_cleanouts", "commercial_junk_removal", "property_cleaning", "local_delivery"]);

  const browserOptOut = navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === "1" || window.doNotTrack === "1";
  function readPreference() {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return saved === "allow" || saved === "decline" ? saved : null;
    } catch {
      return null;
    }
  }
  let preference = readPreference();
  let optedIn = false;
  let collectionReady = false;
  let pageViewQueued = false;
  let renderPreference = () => {};

  function googleCommand() {
    dataLayer.push(arguments);
  }

  function setConsent(command, allowed) {
    googleCommand("consent", command, {
      analytics_storage: allowed ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }

  function queuePageView() {
    if (!optedIn || pageViewQueued || document.readyState === "loading") return;
    pageViewQueued = true;
    dataLayer.push({ ...page, event: "analytics_page_view" });
  }

  function applyPreference(choice) {
    preference = choice;
    optedIn = !browserOptOut && preference === "allow";
    window[disableKey] = !(collectionReady && optedIn);
    setConsent("update", optedIn);
    queuePageView();
    renderPreference();
  }

  // The reviewed GTM container must register readiness before GA4 can send.
  window[disableKey] = true;
  setConsent("default", false);
  googleCommand("set", {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  window.siteAnalytics = {
    enableCollection() {
      collectionReady = true;
      window[disableKey] = !optedIn;
    },
    track(event, value) {
      if (!optedIn) return false;
      const message = { ...page, event };
      switch (event) {
        case "click_to_call":
        case "click_to_text":
          break;
        case "quote_form_start":
        case "generate_lead":
          if (!formTypes.has(value)) return;
          message.form_type = value;
          break;
        case "service_category_click":
          if (!serviceCategories.has(value)) return;
          message.service_category = value;
          break;
        default:
          return;
      }
      dataLayer.push(message);
      return true;
    },
  };

  dataLayer.push(page);
  if (preference && !browserOptOut) applyPreference(preference);

  function syncPreference() {
    const saved = readPreference();
    if (saved !== preference) applyPreference(saved);
  }
  window.addEventListener("storage", (event) => {
    if (event.key === preferenceKey || event.key === null) syncPreference();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) syncPreference();
  });

  document.addEventListener("DOMContentLoaded", () => {
    queuePageView();
    const settings = document.querySelector("[data-analytics-settings]");
    const spanish = document.documentElement.lang === "es";
    const panel = document.createElement("section");
    panel.className = "analytics-consent";
    panel.setAttribute("aria-labelledby", "analytics-consent-title");
    panel.hidden = true;
    panel.innerHTML = `
      <h2 id="analytics-consent-title">${spanish ? "Preferencias de analítica" : "Analytics preferences"}</h2>
      <p>${spanish ? "La analítica es opcional y nos ayuda a mejorar el sitio." : "Optional analytics helps us improve this website."}
        <a href="/privacy#analytics-preferences">${spanish ? "Política de privacidad" : "Privacy policy"}</a>
      </p>
      <div class="analytics-consent-actions">
        <button type="button" class="btn-secondary" data-analytics-choice="allow">${spanish ? "Aceptar" : "Accept"}</button>
        <button type="button" class="btn-secondary" data-analytics-choice="decline">${spanish ? "Rechazar" : "Decline"}</button>
      </div>`;
    const main = document.querySelector("main");
    if (settings) {
      settings.hidden = false;
      settings.querySelector('[data-analytics-choice="allow"]').disabled = browserOptOut;
    } else if (main) {
      main.before(panel);
    }

    let storageUnavailable = false;
    renderPreference = () => {
      if (panel.contains(document.activeElement) && preference) main?.focus({ preventScroll: true });
      panel.hidden = browserOptOut || preference !== null;
      const status = settings?.querySelector("[role=status]");
      if (status) {
        status.textContent = browserOptOut ? "Analytics is off because of your browser privacy preference."
          : optedIn ? "Analytics is allowed." : "Analytics is off.";
        if (storageUnavailable) status.textContent += " Your browser could not save this choice for future visits.";
      }
    };
    renderPreference();

    (settings || panel).addEventListener("click", (event) => {
      const choice = event.target.closest("[data-analytics-choice]")?.dataset.analyticsChoice;
      if ((choice !== "allow" && choice !== "decline") || (choice === "allow" && browserOptOut)) return;
      try {
        localStorage.setItem(preferenceKey, choice);
        storageUnavailable = false;
      } catch {
        storageUnavailable = true;
      }
      applyPreference(choice);
    });
  });
})();
