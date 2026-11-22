(function () {
  "use strict";

  /* =========================================================
     CONFIG — keep in sync with the hours shown on the pages.
     Day index: 0 = Sunday … 6 = Saturday. null = closed.
     Times in 24h decimal (8.5 = 8:30).
     ========================================================= */
  const HOURS = {
    0: null,
    1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 18], 5: [8, 18],
    6: [9, 14]
  };
  const SLOT_MINUTES = 30;          // spacing of precise appointment times
  const LAST_SLOT_BEFORE_CLOSE = 1; // hours: last appointment starts 1h before closing
  const DROPOFF_WINDOWS = [         // [key, start, end] — labels come from the text table below
    ["early", 8, 9.5],
    ["late", 9.5, 12],
    ["afternoon", 12, 16]
  ];

  /* =========================================================
     TEXT — English / French. Language comes from <html lang>.
     ========================================================= */
  const LANG = (document.documentElement.lang || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
  const TEXT = {
    en: {
      locale: "en-CA",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      chooseOption: "Please choose an option.",
      invalidEmail: "Please enter a valid email address.",
      invalidVin: "A VIN has 17 letters and numbers (no I, O or Q).",
      invalidDate: "Please choose a valid date.",
      makeSelection: "Please make a selection.",
      completeField: "Please complete this field.",
      reviewFields: "Please review the highlighted fields.",
      pickDateTimes: "Select a date to see available times.",
      pickDateWindows: "Select a date to see drop-off windows.",
      closedDay: "We are closed on this day. Please choose another date.",
      noWindows: "No drop-off windows available on this day.",
      noTimesLeft: "No times remain on this date. Please choose another date.",
      openOnDay: (a, b) => `Open ${a} – ${b} on this day.`,
      selectService: "Please select at least one service.",
      windows: { early: "Early morning", late: "Late morning", afternoon: "Afternoon" },
      sum: {
        service: "Service", vehicle: "Vehicle", arrival: "Arrival", date: "Date",
        window: "Drop-off window", time: "Time", pickup: "Vehicle needed back",
        waiting: "Waiting", contact: "Contact",
        dropoff: "Vehicle drop-off", scheduled: "Appointment at a precise time"
      },
      time: (h, m) => `${h}:${m}`
    },
    fr: {
      locale: "fr-CA",
      openMenu: "Ouvrir le menu",
      closeMenu: "Fermer le menu",
      chooseOption: "Veuillez choisir une option.",
      invalidEmail: "Veuillez entrer une adresse courriel valide.",
      invalidVin: "Un NIV compte 17 lettres et chiffres (sans I, O ni Q).",
      invalidDate: "Veuillez choisir une date valide.",
      makeSelection: "Veuillez faire une sélection.",
      completeField: "Veuillez remplir ce champ.",
      reviewFields: "Veuillez vérifier les champs indiqués.",
      pickDateTimes: "Choisissez une date pour voir les heures disponibles.",
      pickDateWindows: "Choisissez une date pour voir les plages de dépôt.",
      closedDay: "Nous sommes fermés ce jour-là. Veuillez choisir une autre date.",
      noWindows: "Aucune plage de dépôt disponible ce jour-là.",
      noTimesLeft: "Aucune heure n'est disponible à cette date. Veuillez choisir une autre date.",
      openOnDay: (a, b) => `Ouvert de ${a} à ${b} ce jour-là.`,
      selectService: "Veuillez sélectionner au moins un service.",
      windows: { early: "Début de matinée", late: "Fin de matinée", afternoon: "Après-midi" },
      sum: {
        service: "Service", vehicle: "Véhicule", arrival: "Arrivée", date: "Date",
        window: "Plage de dépôt", time: "Heure", pickup: "Retour du véhicule",
        waiting: "Attente", contact: "Coordonnées",
        dropoff: "Dépôt du véhicule", scheduled: "Rendez-vous à heure précise"
      },
      time: (h, m) => `${h} h ${m}`
    }
  };
  const T = TEXT[LANG];

  /* ---------- Header background on scroll ---------- */
  const header = document.querySelector(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 30);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Mobile navigation ---------- */
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  const setNav = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? T.closeMenu : T.openMenu);
    document.body.style.overflow = open ? "hidden" : "";
  };
  toggle.addEventListener("click", () => setNav(!nav.classList.contains("open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setNav(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setNav(false); });

  /* ---------- Reveal on scroll ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const siblings = Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"));
        el.style.transitionDelay = Math.min(siblings.indexOf(el) * 80, 400) + "ms";
        el.classList.add("visible");
        io.unobserve(el);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("visible"));
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll(".year").forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* =========================================================
     Form helpers
     ========================================================= */
  const fieldOf = (el) => el.closest("[data-group]") || el.closest(".field");

  const clearError = (field) => {
    if (!field) return;
    field.classList.remove("has-error");
    const msg = field.querySelector(":scope > .error-msg");
    if (msg) msg.remove();
  };
  const showError = (field, text) => {
    clearError(field);
    field.classList.add("has-error");
    const msg = document.createElement("span");
    msg.className = "error-msg";
    msg.textContent = text;
    field.appendChild(msg);
  };

  const messageFor = (el) => {
    const v = el.validity;
    if (el.type === "radio") return T.chooseOption;
    if (v.typeMismatch && el.type === "email") return T.invalidEmail;
    if (v.patternMismatch && el.name === "vin") return T.invalidVin;
    if (v.rangeUnderflow || v.rangeOverflow) return T.invalidDate;
    if (el.tagName === "SELECT") return T.makeSelection;
    return T.completeField;
  };

  /** Validates all enabled controls; returns first invalid element or null. */
  const validate = (form, extraChecks) => {
    let firstInvalid = null;
    const seen = new Set();
    form.querySelectorAll("input, select, textarea").forEach((el) => {
      const field = fieldOf(el);
      if (!field || seen.has(field)) return;
      if (el.willValidate && !el.checkValidity()) {
        seen.add(field);
        showError(field, el.validationMessageCustom || messageFor(el));
        firstInvalid = firstInvalid || el;
      } else {
        clearError(field);
      }
    });
    if (extraChecks) {
      extraChecks().forEach(([el, field, text]) => {
        showError(field, text);
        firstInvalid = firstInvalid || el;
      });
    }
    return firstInvalid;
  };

  const wireClearOnInput = (form) => {
    form.addEventListener("input", (e) => clearError(fieldOf(e.target)));
    form.addEventListener("change", (e) => clearError(fieldOf(e.target)));
  };

  const setStatus = (status, text, type) => {
    status.textContent = text;
    status.className = "form-status" + (type ? " " + type : "");
  };

  /* ---------- Simple forms (contact page) ---------- */
  document.querySelectorAll("form.js-validate").forEach((form) => {
    const status = form.querySelector(".form-status");
    wireClearOnInput(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const bad = validate(form);
      if (bad) {
        bad.focus();
        setStatus(status, T.reviewFields, "error");
        return;
      }
      // TODO: send to your form service / backend here.
      setStatus(status, form.dataset.success, "success");
      form.reset();
    });
  });

  /* =========================================================
     Booking form (appointment page)
     ========================================================= */
  const booking = document.getElementById("booking-form");
  if (!booking) return;

  const $ = (sel) => booking.querySelector(sel);
  const status = $(".form-status");
  const dateInput = $("#date");
  const dateHint = document.getElementById("date-hint");
  const defaultHint = dateHint.textContent;
  const slotBox = document.getElementById("time-slots");
  const windowBox = document.getElementById("dropoff-windows");
  const dropoffWrap = document.getElementById("dropoff-fields");
  const scheduledWrap = document.getElementById("scheduled-fields");
  wireClearOnInput(booking);

  const pad = (n) => String(n).padStart(2, "0");
  const fmtTime = (t) => T.time(Math.floor(t), pad(Math.round((t % 1) * 60)));
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const empty = (text) => `<p class="slot-empty">${text}</p>`;

  /* Year list */
  const yearSel = $("#year");
  const maxYear = new Date().getFullYear() + 1;
  for (let y = maxYear; y >= 1970; y--) yearSel.add(new Option(y, y));

  /* "Other" make */
  const otherField = document.getElementById("other-make-field");
  const otherInput = $("#other-make");
  $("#make").addEventListener("change", (e) => {
    const isOther = e.target.value === "Other";
    otherField.hidden = !isOther;
    otherInput.disabled = !isOther;
    if (isOther) otherInput.focus();
  });

  /* Date limits: from today to 3 months ahead */
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today);
  maxDate.setMonth(maxDate.getMonth() + 3);
  dateInput.min = toISO(today);
  dateInput.max = toISO(maxDate);

  /** Returns hours for a date, or null if closed. */
  const hoursFor = (iso) => (iso ? HOURS[parseISO(iso).getDay()] : undefined);

  /** Current time as decimal hours if date is today, else -1 */
  const nowCutoff = (iso) => {
    if (iso !== toISO(new Date())) return -1;
    const n = new Date();
    return n.getHours() + n.getMinutes() / 60 + 0.5; // need at least 30 min notice
  };

  const radio = (name, value, label, disabled) =>
    `<label class="slot${disabled ? " is-disabled" : ""}"><input type="radio" name="${name}" value="${value}" required${disabled ? " disabled" : ""}><span>${label}</span></label>`;

  const renderSlots = () => {
    const iso = dateInput.value;
    const h = hoursFor(iso);

    if (!iso) {
      slotBox.innerHTML = empty(T.pickDateTimes);
      windowBox.innerHTML = empty(T.pickDateWindows);
      return;
    }
    if (h === null) {
      slotBox.innerHTML = empty(T.closedDay);
      windowBox.innerHTML = empty(T.closedDay);
      return;
    }

    const cutoff = nowCutoff(iso);
    const [open, close] = h;

    // Precise appointment times
    let html = "";
    for (let t = open; t <= close - LAST_SLOT_BEFORE_CLOSE + 1e-9; t += SLOT_MINUTES / 60) {
      const label = fmtTime(t);
      html += radio("time", label, label, t < cutoff);
    }
    slotBox.innerHTML = html;

    // Drop-off windows clipped to opening hours; drop any shorter than 1h,
    // and make the first window start at opening time.
    const windows = DROPOFF_WINDOWS
      .map(([key, s, e]) => [T.windows[key], Math.max(s, open), Math.min(e, close)])
      .filter(([, s, e]) => e - s >= 1);
    if (windows.length) windows[0][1] = open;
    windowBox.innerHTML = windows.map(([name, start, end]) => {
      const range = `${fmtTime(start)} – ${fmtTime(end)}`;
      return radio("dropoffWindow", `${name} (${range})`, `${name}<small>${range}</small>`, end <= cutoff);
    }).join("") || empty(T.noWindows);
  };

  dateInput.addEventListener("change", () => {
    const h = hoursFor(dateInput.value);
    dateInput.setCustomValidity(h === null ? "closed" : "");
    if (h === null) {
      showError(fieldOf(dateInput), T.closedDay);
      dateHint.textContent = defaultHint;
    } else if (h) {
      dateHint.textContent = T.openOnDay(fmtTime(h[0]), fmtTime(h[1]));
    }
    renderSlots();
  });
  // Show the custom closed message on submit too
  Object.defineProperty(dateInput, "validationMessageCustom", {
    get: () => (dateInput.validity.customError ? T.closedDay : null)
  });

  /* Drop-off vs precise time */
  const setMode = (mode) => {
    const isDrop = mode === "dropoff";
    const isSched = mode === "scheduled";
    dropoffWrap.hidden = !isDrop;
    scheduledWrap.hidden = !isSched;
    dropoffWrap.querySelector("fieldset").disabled = !isDrop;
    scheduledWrap.querySelector("fieldset").disabled = !isSched;
    renderSlots();
  };
  booking.querySelectorAll('input[name="arrival"]').forEach((r) =>
    r.addEventListener("change", () => setMode(r.value)));

  /* Submit */
  booking.addEventListener("submit", (e) => {
    e.preventDefault();
    setStatus(status, "");

    const bad = validate(booking, () => {
      const errs = [];
      const services = booking.querySelectorAll('input[name="services"]');
      if (!Array.from(services).some((c) => c.checked)) {
        errs.push([services[0], fieldOf(services[0]), T.selectService]);
      }
      // Guard: a mode and a valid date are chosen, but no selectable slot remains (e.g. late today)
      const mode = (booking.querySelector('input[name="arrival"]:checked') || {}).value;
      const groupName = mode === "dropoff" ? "dropoffWindow" : mode === "scheduled" ? "time" : null;
      if (groupName && dateInput.value && dateInput.validity.valid &&
          !booking.querySelector(`input[name="${groupName}"]:not(:disabled)`)) {
        const box = groupName === "time" ? slotBox : windowBox;
        errs.push([dateInput, fieldOf(box), T.noTimesLeft]);
      }
      return errs;
    });

    if (bad) {
      bad.focus({ preventScroll: true });
      fieldOf(bad).scrollIntoView({ behavior: "smooth", block: "center" });
      setStatus(status, T.reviewFields, "error");
      return;
    }

    const data = new FormData(booking);
    const S = T.sum;
    const services = data.getAll("services").join(", ");
    const make = data.get("make") === "Other" ? data.get("otherMake") : data.get("make");
    const date = parseISO(data.get("date")).toLocaleDateString(T.locale, {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
    const isDrop = data.get("arrival") === "dropoff";

    const rows = [
      [S.service, services],
      [S.vehicle, `${data.get("year")} ${make} ${data.get("model")}`.trim()],
      [S.arrival, isDrop ? S.dropoff : S.scheduled],
      [S.date, date],
      isDrop ? [S.window, data.get("dropoffWindow")] : [S.time, data.get("time")],
      isDrop ? [S.pickup, data.get("pickup")] : [S.waiting, data.get("waiting")],
      [S.contact, `${data.get("phone")} · ${data.get("email")}`]
    ];

    /*
     * TODO: send the booking to your backend or a form service, e.g.:
     *   data.append("language", LANG);
     *   fetch("https://formspree.io/f/your-id", {
     *     method: "POST", body: data, headers: { Accept: "application/json" }
     *   });
     */

    const summary = document.getElementById("booking-summary");
    summary.innerHTML = "";
    rows.forEach(([k, v]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = k;
      dd.textContent = v;
      div.append(dt, dd);
      summary.appendChild(div);
    });
    document.getElementById("confirm-name").textContent = data.get("name").trim().split(/\s+/)[0];

    const confirmation = document.getElementById("booking-confirmation");
    booking.hidden = true;
    confirmation.hidden = false;
    confirmation.focus({ preventScroll: true });
    window.scrollTo({ top: confirmation.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
  });
})();
