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
  function hasPreference() {
    try {
      return !browserOptOut && localStorage.getItem(preferenceKey) === "allow";
    } catch {
      return false;
    }
  }
  let optedIn = hasPreference();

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

  function revokeConsent() {
    optedIn = false;
    window[disableKey] = true;
    setConsent("update", false);
  }

  // Keep the published GA4 configuration off until the reviewed GTM version
  // explicitly enables collection during Consent Initialization.
  window[disableKey] = true;
  setConsent("default", optedIn);
  googleCommand("set", {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  window.siteAnalytics = {
    enableCollection() {
      if (optedIn && hasPreference()) window[disableKey] = false;
    },
    track(event, value) {
      const message = { ...page, event };
      switch (event) {
        case "analytics_page_view":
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
    },
  };

  dataLayer.push(page);

  window.addEventListener("storage", (event) => {
    if ((event.key === preferenceKey || event.key === null) && optedIn && !hasPreference()) revokeConsent();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && optedIn && !hasPreference()) revokeConsent();
  });

  document.addEventListener("DOMContentLoaded", () => {
    window.siteAnalytics.track("analytics_page_view");
    const settings = document.querySelector("[data-analytics-settings]");
    if (!settings) return;

    const status = settings.querySelector("[role=status]");
    const allow = settings.querySelector('[data-analytics-choice="allow"]');
    status.textContent = browserOptOut ? "Analytics is off because of your browser privacy preference."
      : optedIn ? "Analytics is allowed." : "Analytics is off.";
    allow.disabled = browserOptOut;
    settings.hidden = false;

    settings.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-analytics-choice]")?.dataset.analyticsChoice;
      if (!choice || (choice === "allow" && browserOptOut)) return;
      if (choice === "decline") revokeConsent();
      try {
        localStorage.setItem(preferenceKey, choice);
      } catch {
        status.textContent = "Analytics is off. Your browser could not save the preference.";
        return;
      }
      window.location.reload();
    });
  });
})();
