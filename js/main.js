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
    6: [9, 17]
  };
  const SLOT_MINUTES = 30;          // spacing of precise appointment times
  const LAST_SLOT_BEFORE_CLOSE = 1; // hours: last appointment starts 1h before closing
  // Booking requests are sent to the shop's office app (Garage Exotik Office), where
  // they show up as "Website request (to confirm)" appointments.
  const BOOKING_URL = "https://exotik-garage-office.pages.dev/api/booking";
  const SHOP_PHONE = "514-715-8707";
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
      sending: "Sending…",
      sendFailed: (p) => `Sorry, your request could not be sent. Please try again in a moment or call us at ${p}.`,
      tooMany: (p) => `Too many requests were sent from this connection. Please call us at ${p}.`,
      pickDateTimes: "Select a date to see available times.",
      pickDateWindows: "Select a date to see drop-off windows.",
      closedDay: "We are closed on this day. Please choose another date.",
      noWindows: "No drop-off windows available on this day.",
      noTimesLeft: "No times remain on this date. Please choose another date.",
      openOnDay: (a, b) => `Open ${a} – ${b} on this day.`,
      selectService: "Please select at least one service.",
      pickDate: "Please choose a date.",
      prevMonth: "Previous month",
      nextMonth: "Next month",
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
      sending: "Envoi en cours…",
      sendFailed: (p) => `Désolé, votre demande n'a pas pu être envoyée. Réessayez dans un instant ou appelez-nous au ${p}.`,
      tooMany: (p) => `Trop de demandes ont été envoyées depuis cette connexion. Veuillez nous appeler au ${p}.`,
      pickDateTimes: "Choisissez une date pour voir les heures disponibles.",
      pickDateWindows: "Choisissez une date pour voir les plages de dépôt.",
      closedDay: "Nous sommes fermés ce jour-là. Veuillez choisir une autre date.",
      noWindows: "Aucune plage de dépôt disponible ce jour-là.",
      noTimesLeft: "Aucune heure n'est disponible à cette date. Veuillez choisir une autre date.",
      openOnDay: (a, b) => `Ouvert de ${a} à ${b} ce jour-là.`,
      selectService: "Veuillez sélectionner au moins un service.",
      pickDate: "Veuillez choisir une date.",
      prevMonth: "Mois précédent",
      nextMonth: "Mois suivant",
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

  /** Returns hours for a date, or null if closed. */
  const hoursFor = (iso) => (iso ? HOURS[parseISO(iso).getDay()] : undefined);

  /** Current time as decimal hours if date is today, else -1 */
  const nowCutoff = (iso) => {
    if (iso !== toISO(new Date())) return -1;
    const n = new Date();
    return n.getHours() + n.getMinutes() / 60 + 0.5; // need at least 30 min notice
  };

  /** Can this date be booked? (in range, open, and time left if today) */
  const isBookable = (d) => {
    if (d < today || d > maxDate) return false;
    const h = HOURS[d.getDay()];
    if (!h) return false;
    return nowCutoff(toISO(d)) <= h[1] - LAST_SLOT_BEFORE_CLOSE;
  };

  /* =========================================================
     Inline calendar (always visible, large touch targets)
     ========================================================= */
  const calendar = document.getElementById("calendar");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const monthFmt = new Intl.DateTimeFormat(T.locale, { month: "long", year: "numeric" });
  const dayFmt = new Intl.DateTimeFormat(T.locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const wkFmt = new Intl.DateTimeFormat(T.locale, { weekday: "short" });
  // Week starts Monday; build weekday labels from a known Monday (2024-01-01)
  const weekdays = Array.from({ length: 7 }, (_, i) => cap(wkFmt.format(new Date(2024, 0, 1 + i)).replace(".", "")));

  // First bookable day — the calendar opens on its month
  const firstBookable = (() => {
    const d = new Date(today);
    while (d <= maxDate && !isBookable(d)) d.setDate(d.getDate() + 1);
    return d;
  })();
  let viewYear = firstBookable.getFullYear();
  let viewMonth = firstBookable.getMonth();
  let focusISO = null; // date to focus after re-render (keyboard nav)

  const renderCalendar = () => {
    const first = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7; // Monday = 0
    const selected = dateInput.value;
    const todayISO = toISO(today);
    const canPrev = new Date(viewYear, viewMonth, 0) >= today;          // last day of prev month
    const canNext = new Date(viewYear, viewMonth + 1, 1) <= maxDate;    // first day of next month

    // Roving tabindex: selected day, else first bookable day in view
    let tabISO = null;
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      if (toISO(dt) === selected) { tabISO = selected; break; }
      if (!tabISO && isBookable(dt)) tabISO = toISO(dt);
    }

    let cells = "";
    for (let i = 0; i < offset; i++) cells += '<span class="cal-day cal-empty" aria-hidden="true"></span>';
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      const iso = toISO(dt);
      const ok = isBookable(dt);
      const cls = ["cal-day"];
      if (iso === todayISO) cls.push("is-today");
      if (iso === selected) cls.push("is-selected");
      cells += `<button type="button" class="${cls.join(" ")}" data-date="${iso}"` +
        ` aria-label="${dayFmt.format(dt)}"${iso === selected ? ' aria-pressed="true"' : ""}` +
        `${ok ? "" : " disabled"} tabindex="${iso === tabISO ? 0 : -1}">${d}</button>`;
    }

    calendar.innerHTML =
      `<div class="cal-head">
        <button type="button" class="cal-nav" data-nav="-1" aria-label="${T.prevMonth}"${canPrev ? "" : " disabled"}>‹</button>
        <span class="cal-title" aria-live="polite">${cap(monthFmt.format(first))}</span>
        <button type="button" class="cal-nav" data-nav="1" aria-label="${T.nextMonth}"${canNext ? "" : " disabled"}>›</button>
      </div>
      <div class="cal-grid cal-weekdays" aria-hidden="true">${weekdays.map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="cal-grid cal-days">${cells}</div>`;

    if (focusISO) {
      const btn = calendar.querySelector(`[data-date="${focusISO}"]`);
      if (btn) btn.focus();
      focusISO = null;
    }
  };

  const selectDate = (iso) => {
    dateInput.value = iso;
    clearError(fieldOf(dateInput));
    const h = hoursFor(iso);
    dateHint.textContent = h ? T.openOnDay(fmtTime(h[0]), fmtTime(h[1])) : defaultHint;
    focusISO = iso;
    renderCalendar();
    renderSlots();
  };

  calendar.addEventListener("click", (e) => {
    const nav = e.target.closest(".cal-nav");
    if (nav && !nav.disabled) {
      const m = new Date(viewYear, viewMonth + Number(nav.dataset.nav), 1);
      viewYear = m.getFullYear();
      viewMonth = m.getMonth();
      renderCalendar();
      const again = calendar.querySelector(`.cal-nav[data-nav="${nav.dataset.nav}"]`);
      (again && !again.disabled ? again : calendar.querySelector('.cal-day[tabindex="0"]') || calendar).focus();
      return;
    }
    const day = e.target.closest(".cal-day[data-date]");
    if (day && !day.disabled) selectDate(day.dataset.date);
  });

  // Arrow keys move between days (skipping unavailable ones), crossing months
  calendar.addEventListener("keydown", (e) => {
    const day = e.target.closest(".cal-day[data-date]");
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!day || !step) return;
    e.preventDefault();
    const d = parseISO(day.dataset.date);
    do { d.setDate(d.getDate() + step); } while (d >= today && d <= maxDate && !isBookable(d));
    if (d < today || d > maxDate) return;
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    focusISO = toISO(d);
    renderCalendar();
    const btn = calendar.querySelector(`[data-date="${focusISO}"]`);
    if (btn) { calendar.querySelectorAll(".cal-day[tabindex='0']").forEach((b) => (b.tabIndex = -1)); btn.tabIndex = 0; btn.focus(); }
  });

  renderCalendar();

  const hhmm = (t) => `${pad(Math.floor(t))}:${pad(Math.round((t % 1) * 60))}`;
  const radio = (name, value, label, disabled, at) =>
    `<label class="slot${disabled ? " is-disabled" : ""}"><input type="radio" name="${name}" value="${value}" data-hhmm="${at || ""}" required${disabled ? " disabled" : ""}><span>${label}</span></label>`;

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
      html += radio("time", label, label, t < cutoff, hhmm(t));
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
      return radio("dropoffWindow", `${name} (${range})`, `${name}<small>${range}</small>`, end <= cutoff, hhmm(start));
    }).join("") || empty(T.noWindows);
  };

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
  let sending = false;
  booking.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    setStatus(status, "");

    const bad = validate(booking, () => {
      const errs = [];
      const services = booking.querySelectorAll('input[name="services"]');
      if (!Array.from(services).some((c) => c.checked)) {
        errs.push([services[0], fieldOf(services[0]), T.selectService]);
      }
      // Date is chosen from the calendar (hidden input, so check it manually)
      const calFocus = calendar.querySelector('.cal-day[tabindex="0"]') || calendar;
      if (!dateInput.value) {
        errs.push([calFocus, fieldOf(dateInput), T.pickDate]);
      }
      // Guard: a mode and a date are chosen, but no selectable slot remains (e.g. late today)
      const mode = (booking.querySelector('input[name="arrival"]:checked') || {}).value;
      const groupName = mode === "dropoff" ? "dropoffWindow" : mode === "scheduled" ? "time" : null;
      if (groupName && dateInput.value &&
          !booking.querySelector(`input[name="${groupName}"]:not(:disabled)`)) {
        const box = groupName === "time" ? slotBox : windowBox;
        errs.push([calFocus, fieldOf(box), T.noTimesLeft]);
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

    /* Send the request to the shop's office app. */
    const chosen = booking.querySelector(`input[name="${isDrop ? "dropoffWindow" : "time"}"]:checked`);
    const payload = {
      lang: LANG,
      name: data.get("name"), phone: data.get("phone"), email: data.get("email"),
      contactPref: data.get("contactPref"),
      services: data.getAll("services"), issue: data.get("issue"),
      make, model: data.get("model"), year: data.get("year"),
      mileage: data.get("mileage"), plate: data.get("plate"), vin: data.get("vin"),
      arrival: data.get("arrival"), date: data.get("date"),
      time: chosen ? chosen.dataset.hhmm : "", slot: chosen ? chosen.value : "",
      pickup: data.get("pickup"), waiting: data.get("waiting"),
      website: data.get("website") // spam trap, empty for real visitors
    };
    const submitBtn = booking.querySelector('button[type="submit"]');
    sending = true;
    submitBtn.disabled = true;
    setStatus(status, T.sending);
    let result;
    try {
      const res = await fetch(BOOKING_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      result = await res.json().catch(() => ({}));
      if (!res.ok || !result.ok) throw new Error(res.status === 429 ? "too_many" : "failed");
    } catch (err) {
      setStatus(status, (err.message === "too_many" ? T.tooMany : T.sendFailed)(SHOP_PHONE), "error");
      return;
    } finally {
      sending = false;
      submitBtn.disabled = false;
    }
    setStatus(status, "");

    /* Meta Pixel: count the booking request as a Lead (for Meta ads). The event id
       matches the one the office app sends, so Meta counts the lead once. */
    if (typeof window.fbq === "function") {
      const opts = result.leadEventId ? { eventID: result.leadEventId } : undefined;
      window.fbq("track", "Lead", { content_name: "Rendez-vous", content_category: services, lang: LANG }, opts);
    }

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
