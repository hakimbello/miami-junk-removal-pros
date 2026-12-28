(function () {
  const measurementId = "G-J8TXKXYSYE";
  const disableKey = `ga-disable-${measurementId}`;
  const preferenceKey = "site-analytics-preference";
  const trackedEvents = new Set(["click_to_call", "click_to_text", "quote_cta_click", "generate_lead"]);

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
  let tagScript;
  let tagLoaded = false;
  let configured = false;
  const pendingEvents = [];
  let renderPreference = () => {};
  window[disableKey] = true;

  function pageLocation() {
    const url = new URL(document.querySelector('link[rel="canonical"]').href);
    const query = new URLSearchParams(window.location.search);
    // Only accept short campaign labels. Raw URL paths, queries, and fragments
    // are never copied from the browser location or referrer.
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_id"]) {
      const value = query.get(key);
      if (value && value.length <= 64 && /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/i.test(value) &&
          value.replace(/\D/g, "").length <= 6) url.searchParams.set(key, value);
    }
    return url.href;
  }

  const referrerOrigin = /^https?:\/\//.test(document.referrer) ? new URL(document.referrer).origin : "";
  const pageContext = { page_location: pageLocation(), page_referrer: referrerOrigin };

  function sendEvent(event) {
    window.gtag("event", event, pageContext);
  }

  function setConsent(command, allowed) {
    window.gtag("consent", command, {
      analytics_storage: allowed ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }

  function startCollection() {
    window[disableKey] = false;
    setConsent("update", true);
    if (!configured) {
      configured = true;
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        ...pageContext,
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      sendEvent("page_view");
    }
    for (const event of pendingEvents.splice(0)) sendEvent(event);
  }

  function loadGoogleTag() {
    if (tagScript) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    setConsent("default", false);
    window.gtag("set", {
      ...pageContext,
      send_page_view: false,
      ads_data_redaction: true,
      url_passthrough: false,
    });

    tagScript = document.createElement("script");
    tagScript.async = true;
    tagScript.referrerPolicy = "no-referrer";
    tagScript.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    tagScript.addEventListener("load", () => {
      tagLoaded = true;
      if (optedIn) startCollection();
    });
    tagScript.addEventListener("error", () => {
      tagScript.remove();
      tagScript = undefined;
      pendingEvents.length = 0;
    });
    document.head.append(tagScript);
  }

  function applyPreference(choice) {
    preference = choice;
    const allowed = !browserOptOut && choice === "allow";
    if (allowed !== optedIn) {
      optedIn = allowed;
      if (optedIn) {
        if (tagLoaded) startCollection();
        else loadGoogleTag();
      } else {
        window[disableKey] = true;
        pendingEvents.length = 0;
        if (tagLoaded) setConsent("update", false);
      }
    }
    renderPreference();
  }

  window.siteAnalytics = (event) => {
    if (!optedIn || !trackedEvents.has(event)) return;
    if (configured) sendEvent(event);
    else if (tagScript) pendingEvents.push(event);
  };

  applyPreference(preference);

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
    let storageUnavailable = false;
    let mounted = false;

    const handleChoice = (event) => {
      const choice = event.target.closest("[data-analytics-choice]")?.dataset.analyticsChoice;
      if ((choice !== "allow" && choice !== "decline") || (choice === "allow" && browserOptOut)) return;
      try {
        localStorage.setItem(preferenceKey, choice);
        storageUnavailable = false;
      } catch {
        storageUnavailable = true;
      }
      applyPreference(choice);
    };

    const mountPanel = () => {
      if (mounted || settings) return;
      mounted = true;
      // Keep mobile consent in the page flow after the introductory section.
      if (main?.firstElementChild) main.firstElementChild.after(panel);
      else (main || document.body).append(panel);
      panel.addEventListener("click", handleChoice);
      panel.hidden = browserOptOut || preference !== null;
    };

    renderPreference = () => {
      if (panel.contains(document.activeElement) && preference) main?.focus({ preventScroll: true });
      if (!mounted && !settings && !browserOptOut && preference === null) mountPanel();
      else if (mounted) panel.hidden = browserOptOut || preference !== null;
      const status = settings?.querySelector("[role=status]");
      if (status) {
        status.textContent = browserOptOut ? "Analytics is off because of your browser privacy preference."
          : optedIn ? "Analytics is allowed." : "Analytics is off.";
        if (storageUnavailable) status.textContent += " Your browser could not save this choice for future visits.";
      }
    };

    if (settings) {
      settings.hidden = false;
      settings.querySelector('[data-analytics-choice="allow"]').disabled = browserOptOut;
      settings.addEventListener("click", handleChoice);
      renderPreference();
    } else if (!browserOptOut && preference === null) {
      setTimeout(mountPanel, 0);
    }
  });
})();
