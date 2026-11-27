/**
 * ROYAL ARENA - Core Interactive Controller
 * Handles mobile navigation, smooth page transitions, hero parallax,
 * Cloud Firestore (v10 modular SDK) daily room availability, and 3-step booking wizard.
 */

/* ==========================================================================
   FIREBASE CONFIGURATION (Replace placeholders with your Firebase Console config)
   Collection used: "availability" | Document ID: "YYYY-MM-DD"
   Document shape:  { bookedSlots: ["10:00 AM - 12:30 PM", ...] }
   ========================================================================== */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCp9RDJnugNA3bA7jr7qoVMhvEGkI2IZQ4",
  authDomain: "test-8c114.firebaseapp.com",
  projectId: "test-8c114",
  storageBucket: "test-8c114.firebasestorage.app",
  messagingSenderId: "535506551928",
  appId: "1:535506551928:web:9cbbd8ecd6ecb599fa998d"
};

const FIREBASE_SDK_VERSION = "10.14.1";

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initPageTransitions();
  initHeroParallax();
  initBookingForm();
});

/* --------------------------------------------------------------------------
   1. Mobile Navigation Drawer
   -------------------------------------------------------------------------- */
function initMobileMenu() {
  const toggleBtn = document.getElementById("mobileMenuToggle");
  const drawer = document.getElementById("mobileDrawer");

  if (!toggleBtn || !drawer) return;

  toggleBtn.addEventListener("click", () => {
    const isOpen = drawer.classList.toggle("open");
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    toggleBtn.innerHTML = isOpen
      ? '<i class="fa-solid fa-xmark"></i>'
      : '<i class="fa-solid fa-bars"></i>';
    document.body.style.overflow = isOpen ? "hidden" : "";
  });

  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      drawer.classList.remove("open");
      document.body.style.overflow = "";
    });
  });
}

/* --------------------------------------------------------------------------
   2. Smooth Page Transitions
   -------------------------------------------------------------------------- */
function initPageTransitions() {
  const links = document.querySelectorAll('a[href$=".html"], a[href*=".html?"]');

  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetUrl = link.getAttribute("href");
      if (!targetUrl || targetUrl.startsWith("#") || link.target === "_blank") return;

      e.preventDefault();
      document.body.classList.add("page-leaving");

      setTimeout(() => {
        window.location.href = targetUrl;
      }, 240);
    });
  });
}

/* --------------------------------------------------------------------------
   3. Desktop Hero Floating Parallax (Home Page)
   -------------------------------------------------------------------------- */
function initHeroParallax() {
  const stage = document.querySelector(".hero-floating-stage");
  if (!stage || !window.matchMedia("(pointer: fine)").matches) return;

  window.addEventListener("mousemove", (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 14;
    const y = (e.clientY / window.innerHeight - 0.5) * 14;
    stage.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
}

/* --------------------------------------------------------------------------
   4. Daily Room Availability (Cloud Firestore v10) & 3-Step Booking Wizard
   -------------------------------------------------------------------------- */
function initBookingForm() {
  const form = document.getElementById("reservationForm");
  if (!form) return;

  const fullNameInput = document.getElementById("fullName");
  const mobileInput = document.getElementById("mobileNumber");
  const serviceSelect = document.getElementById("serviceType");
  const durationGroup = document.getElementById("durationGroup");
  const durationSelect = document.getElementById("duration");
  const selectionTitleGroup = document.getElementById("selectionTitleGroup");
  const selectionTitleLabel = document.getElementById("selectionTitleLabel");
  const titleInput = document.getElementById("selectionTitle");
  const peopleSelect = document.getElementById("peopleCount");
  const dateInput = document.getElementById("preferredDate");
  const timeSlotSelect = document.getElementById("timeSlot");
  const notesInput = document.getElementById("additionalNotes");

  const stepperItems = [...document.querySelectorAll(".stepper-item")];
  const stepPanels = [...document.querySelectorAll(".wizard-step")];
  const stepperProgress = document.getElementById("stepperProgress");

  const step1Error = document.getElementById("step1Error");
  const step2Error = document.getElementById("step2Error");
  const formError = document.getElementById("formError");

  // Availability Elements
  const prevDayBtn = document.getElementById("prevDayBtn");
  const nextDayBtn = document.getElementById("nextDayBtn");
  const selectedDayLabel = document.getElementById("selectedDayLabel");
  const selectedDaySub = document.getElementById("selectedDaySub");
  const availabilityBody = document.getElementById("availabilityTableBody");
  const slotHint = document.getElementById("slotSelectionHint");
  const slotHintText = document.getElementById("slotSelectionHintText");
  const wizardCard = document.querySelector(".booking-wizard-card");

  const TIME_SLOTS = [
    "10:00 AM - 12:30 PM",
    "12:30 PM - 03:00 PM",
    "03:00 PM - 05:30 PM",
    "05:30 PM - 08:00 PM",
    "08:00 PM - 10:30 PM"
  ];

  // Availability window: Yesterday (-1) through 2 days from Today (+2)
  const MIN_DAY_OFFSET = -1;
  const MAX_DAY_OFFSET = 2;

  // Fallback mock schedule (used only if Firebase config still has placeholders)
  const MOCK_DAY_SCHEDULES = {
    "-1": ["Booked", "Available", "Booked", "Booked", "Available"],
    "0":  ["Booked", "Available", "Available", "Booked", "Available"],
    "1":  ["Available", "Booked", "Booked", "Available", "Available"],
    "2":  ["Available", "Available", "Booked", "Available", "Booked"]
  };

  let dayOffset = 0;
  let currentStep = 1;
  const completedSteps = new Set();

  // Firestore runtime state
  let firestoreClientPromise = null;
  let activeFetchId = 0;
  const bookedSlotsCache = new Map();

  function isFirebaseConfigured() {
    return Boolean(
      FIREBASE_CONFIG &&
      FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      !FIREBASE_CONFIG.apiKey.includes("YOUR_") &&
      !FIREBASE_CONFIG.projectId.includes("YOUR_")
    );
  }

  async function getFirestoreClient() {
    if (!isFirebaseConfigured()) return null;
    if (firestoreClientPromise) return firestoreClientPromise;

    firestoreClientPromise = (async () => {
      try {
        const [{ initializeApp, getApps, getApp }, firestoreMod] = await Promise.all([
          import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
          import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
        ]);

        const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
        const db = firestoreMod.getFirestore(app);
        return { db, doc: firestoreMod.doc, getDoc: firestoreMod.getDoc };
      } catch (err) {
        console.warn("[Royal Arena] Unable to initialize Firebase SDK. Using safe fallback.", err);
        return null;
      }
    })();

    return firestoreClientPromise;
  }

  async function fetchBookedSlotsForDate(isoDate, offset) {
    if (!isFirebaseConfigured()) {
      const mockStatuses = MOCK_DAY_SCHEDULES[String(offset)] || [];
      return new Set(TIME_SLOTS.filter((_, idx) => mockStatuses[idx] === "Booked"));
    }

    const client = await getFirestoreClient();
    if (!client) {
      // Safe network/SDK fallback: return cached data if available, otherwise empty set (Available)
      return bookedSlotsCache.get(isoDate) || new Set();
    }

    try {
      const ref = client.doc(client.db, "availability", isoDate);
      const snap = await client.getDoc(ref);

      if (!snap.exists()) {
        // Missing document means no bookings recorded for this date -> all slots Available
        const emptySet = new Set();
        bookedSlotsCache.set(isoDate, emptySet);
        return emptySet;
      }

      const data = snap.data();
      const rawList = Array.isArray(data?.bookedSlots) ? data.bookedSlots : [];
      const validSet = new Set(
        rawList.filter((slot) => typeof slot === "string" && TIME_SLOTS.includes(slot))
      );

      bookedSlotsCache.set(isoDate, validSet);
      return validSet;
    } catch (err) {
      console.warn(`[Royal Arena] Firestore read failed for ${isoDate}. Using safe fallback.`, err);
      return bookedSlotsCache.get(isoDate) || new Set();
    }
  }

  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDateByOffset(offset) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }

  function getRelativeDayTitle(offset, dateObj) {
    if (offset === 0) return "Today";
    if (offset === 1) return "Tomorrow";
    if (offset === -1) return "Yesterday";
    return dateObj.toLocaleDateString("en-US", { weekday: "long" });
  }

  function renderRows(isoDate, targetDate, bookedSet) {
    if (!availabilityBody) return;

    availabilityBody.innerHTML = "";

    TIME_SLOTS.forEach((slot) => {
      const isBooked = bookedSet.has(slot);
      const status = isBooked ? "Booked" : "Available";
      const isAvailable = !isBooked;
      const isSelectable = isAvailable && dayOffset >= 0;
      const isCurrentlySelected =
        isSelectable &&
        dateInput.value === isoDate &&
        timeSlotSelect.value === slot;

      const tr = document.createElement("tr");
      tr.className = `slot-row ${
        isSelectable ? "available" : isAvailable ? "past-available" : "booked"
      }${isCurrentlySelected ? " selected-slot" : ""}`;

      if (isSelectable) {
        tr.setAttribute("tabindex", "0");
        tr.setAttribute("role", "button");
        tr.setAttribute("aria-label", `Select ${slot} on ${selectedDaySub ? selectedDaySub.textContent : isoDate}`);
      }

      tr.innerHTML = `
        <td>
          <span class="slot-time-text">
            <i class="fa-regular fa-clock"></i> ${slot}
          </span>
        </td>
        <td class="slot-status-cell">
          <span class="status-badge ${isAvailable ? "available" : "booked"}">
            <i class="fa-solid ${isAvailable ? "fa-check" : "fa-lock"}"></i> ${status}
          </span>
        </td>
      `;

      if (isSelectable) {
        const selectThisSlot = () => {
          timeSlotSelect.value = slot;
          dateInput.value = isoDate;

          renderAvailabilityTable();

          if (slotHint && slotHintText) {
            const labelDay = getRelativeDayTitle(dayOffset, targetDate);
            slotHintText.textContent = `Selected ${slot} (${labelDay}) — pre-filled in Step 3 below.`;
            slotHint.style.display = "flex";
          }

          if (wizardCard) {
            wizardCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        };

        tr.addEventListener("click", selectThisSlot);
        tr.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectThisSlot();
          }
        });
      }

      availabilityBody.appendChild(tr);
    });

    // Hide selection hint if the selected slot turned out to be booked in Firestore
    if (
      slotHint &&
      slotHint.style.display !== "none" &&
      dateInput.value === isoDate &&
      bookedSet.has(timeSlotSelect.value)
    ) {
      slotHint.style.display = "none";
    }
  }

  async function renderAvailabilityTable() {
    if (!availabilityBody) return;

    if (prevDayBtn) prevDayBtn.disabled = dayOffset <= MIN_DAY_OFFSET;
    if (nextDayBtn) nextDayBtn.disabled = dayOffset >= MAX_DAY_OFFSET;

    const targetDate = getDateByOffset(dayOffset);
    const isoDate = toISODate(targetDate);

    if (selectedDayLabel) {
      selectedDayLabel.textContent = getRelativeDayTitle(dayOffset, targetDate);
    }
    if (selectedDaySub) {
      selectedDaySub.textContent = targetDate.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }

    // Immediate non-blocking render from cache (or Available) to keep layout rock-solid
    const initialSet = isFirebaseConfigured()
      ? (bookedSlotsCache.get(isoDate) || new Set())
      : new Set(TIME_SLOTS.filter((_, idx) => (MOCK_DAY_SCHEDULES[String(dayOffset)] || [])[idx] === "Booked"));

    renderRows(isoDate, targetDate, initialSet);

    if (!isFirebaseConfigured()) return;

    const requestId = ++activeFetchId;
    const latestBookedSet = await fetchBookedSlotsForDate(isoDate, dayOffset);

    // Prevent stale async responses if user switched days rapidly
    if (requestId !== activeFetchId) return;

    renderRows(isoDate, targetDate, latestBookedSet);
  }

  if (prevDayBtn) {
    prevDayBtn.addEventListener("click", () => {
      if (dayOffset > MIN_DAY_OFFSET) {
        dayOffset -= 1;
        renderAvailabilityTable();
      }
    });
  }

  if (nextDayBtn) {
    nextDayBtn.addEventListener("click", () => {
      if (dayOffset < MAX_DAY_OFFSET) {
        dayOffset += 1;
        renderAvailabilityTable();
      }
    });
  }

  // Restrict date picker min to Today and max to +2 Days (matches availability window)
  if (dateInput) {
    const todayISO = toISODate(getDateByOffset(0));
    const maxISO = toISODate(getDateByOffset(MAX_DAY_OFFSET));
    dateInput.setAttribute("min", todayISO);
    dateInput.setAttribute("max", maxISO);
    dateInput.value = todayISO;
  }

  // Contextual UI updates based on selected Experience Category
  function updateServiceContext() {
    const type = serviceSelect.value;

    if (!type) {
      durationGroup.style.display = "none";
      selectionTitleGroup.style.display = "none";
      peopleSelect.innerHTML = `<option value="1 Person">1 Person</option>`;
      return;
    }

    selectionTitleGroup.style.display = "flex";

    if (type === "Gaming Session") {
      durationGroup.style.display = "flex";
      durationSelect.innerHTML = `
        <option value="1 Hour PS5 Session">1 Hour PS5 Session</option>
        <option value="2 Hours PS5 Session">2 Hours PS5 Session</option>
      `;
      peopleSelect.innerHTML = `
        <option value="1 Person">1 Person</option>
        <option value="2 Persons">2 Persons</option>
        <option value="4 Persons">4 Persons</option>
      `;
      selectionTitleLabel.innerHTML = '<i class="fa-solid fa-gamepad"></i> Preferred PS5 Game';
      titleInput.placeholder = "e.g., Marvel's Spider-Man 2, GTA V";
    } else if (type === "Movie Package") {
      durationGroup.style.display = "flex";
      durationSelect.innerHTML = `
        <option value="2.5 Hours Private Screening">2.5 Hours Private Screening</option>
      `;
      peopleSelect.innerHTML = `
        <option value="1 Person">1 Person</option>
        <option value="2 Persons">2 Persons</option>
        <option value="4 Persons">4 Persons</option>
        <option value="8 Persons">8 Persons (VIP Group)</option>
      `;
      selectionTitleLabel.innerHTML = '<i class="fa-solid fa-film"></i> Movie Title (or Custom Request)';
      titleInput.placeholder = "e.g., Interstellar, Inception, or Custom Request";
    } else {
      durationGroup.style.display = "none";
      peopleSelect.innerHTML = `
        <option value="Private Group (Up to 8 Persons)">Private Group (Up to 8 Persons)</option>
        <option value="Extended Group (8+ Persons)">Extended Group (8+ Persons)</option>
      `;
      selectionTitleLabel.innerHTML = '<i class="fa-solid fa-cake-candles"></i> Celebration Notes / Song & Game Preferences';
      titleInput.placeholder = "e.g., Guitar + JBL Karaoke + PS5 Setup (Rs. 5,500 Package)";
    }
  }

  // Parse URL query parameters for seamless pre-selection
  const params = new URLSearchParams(window.location.search);
  const preService = params.get("service");
  const preTitle = params.get("title");
  const preDuration = params.get("duration");
  const prePeople = params.get("people");

  if (preService && [...serviceSelect.options].some((o) => o.value === preService)) {
    serviceSelect.value = preService;
  }

  updateServiceContext();

  if (preDuration && [...durationSelect.options].some((o) => o.value === preDuration)) {
    durationSelect.value = preDuration;
  }
  if (prePeople && [...peopleSelect.options].some((o) => o.value === prePeople)) {
    peopleSelect.value = prePeople;
  }
  if (preTitle) {
    titleInput.value = preTitle;
  }

  serviceSelect.addEventListener("change", () => {
    step2Error.classList.remove("visible");
    updateServiceContext();
  });

  dateInput.addEventListener("change", renderAvailabilityTable);
  timeSlotSelect.addEventListener("change", renderAvailabilityTable);

  function goToStep(targetStep) {
    currentStep = targetStep;

    stepPanels.forEach((panel) => {
      const panelStep = Number(panel.dataset.stepPanel);
      panel.classList.toggle("active", panelStep === currentStep);
    });

    stepperItems.forEach((item) => {
      const itemStep = Number(item.dataset.step);
      const isCompleted = completedSteps.has(itemStep);
      const isActive = itemStep === currentStep;

      item.classList.toggle("active", isActive);
      item.classList.toggle("completed", isCompleted && !isActive);
      item.setAttribute("aria-selected", String(isActive));
      item.disabled = !(isCompleted || itemStep <= currentStep);
    });

    const highestReached = Math.max(currentStep, ...completedSteps, 1);
    const fillPercent = ((highestReached - 1) / 2) * 100;
    if (stepperProgress) {
      stepperProgress.style.width = `${fillPercent}%`;
    }
  }

  function handleStep1Next() {
    const fullName = fullNameInput.value.trim();
    const mobile = mobileInput.value.trim();

    if (!fullName || !mobile) {
      step1Error.classList.add("visible");
      if (!fullName) fullNameInput.focus();
      else mobileInput.focus();
      return;
    }

    step1Error.classList.remove("visible");
    completedSteps.add(1);
    goToStep(2);
  }

  function handleStep2Next() {
    const selectedService = serviceSelect.value;

    if (!selectedService) {
      step2Error.classList.add("visible");
      serviceSelect.focus();
      return;
    }

    step2Error.classList.remove("visible");
    completedSteps.add(2);
    goToStep(3);
  }

  document.getElementById("step1NextBtn").addEventListener("click", handleStep1Next);
  document.getElementById("step2NextBtn").addEventListener("click", handleStep2Next);

  document.querySelectorAll(".wizard-prev-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prevStep = Number(btn.dataset.prevStep);
      goToStep(prevStep);
    });
  });

  stepperItems.forEach((item) => {
    item.addEventListener("click", () => {
      if (item.disabled) return;
      const target = Number(item.dataset.step);
      goToStep(target);
    });
  });

  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && currentStep < 3) {
      e.preventDefault();
      if (currentStep === 1) handleStep1Next();
      else if (currentStep === 2) handleStep2Next();
    }
  });

  // Final Step 3 Submit -> Sends WhatsApp Booking Message
  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const fullName = fullNameInput.value.trim();
    const mobile = mobileInput.value.trim();
    const serviceType = serviceSelect.value;
    const duration =
      serviceType === "Birthday Package"
        ? "Full Birthday Setup (Rs. 5,500)"
        : durationSelect.value;
    const people = peopleSelect.value;
    const selectionTitle = titleInput.value.trim() || "To be decided at venue";
    const prefDate = dateInput.value;
    const timeSlot = timeSlotSelect.value;
    const notes = notesInput.value.trim();

    if (!prefDate || !timeSlot || !people) {
      formError.classList.add("visible");
      return;
    }
    formError.classList.remove("visible");

    completedSteps.add(3);
    goToStep(3);

    const messageLines = [
      "*ROYAL ARENA - NEW RESERVATION*",
      "--------------------------------",
      `*Name:* ${fullName}`,
      `*Mobile:* ${mobile}`,
      `*Service:* ${serviceType}`,
      `*Package / Duration:* ${duration}`,
      `*Group Size:* ${people}`,
      `*Selection / Details:* ${selectionTitle}`,
      `*Preferred Date:* ${prefDate}`,
      `*Time Slot:* ${timeSlot}`,
      notes ? `*Extra Notes:* ${notes}` : null,
      "--------------------------------",
      "Sent via Royal Arena Badulla Official Portal"
    ].filter(Boolean);

    const encodedText = encodeURIComponent(messageLines.join("\n"));
    const whatsappUrl = `https://wa.me/94706821331?text=${encodedText}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  });

  renderAvailabilityTable();
  goToStep(1);
}