/* =========================================
   RAVENRESCUE SOS
   Vanilla JavaScript
========================================= */

/* =========================================
   STATE
========================================= */

const state = {
  emergencyType: "medical",

  priority: 4,

  victims: 1,

  latitude: null,

  longitude: null,

  locationAccuracy: null,
};

/* =========================================
   ELEMENTS
========================================= */

const form = document.getElementById("sosForm");

const emergencyCards = document.querySelectorAll(".emergency-card");

const priorityButtons = document.querySelectorAll(".priority");

const peopleValue = document.getElementById("peopleValue");

const minusBtn = document.getElementById("minusBtn");

const plusBtn = document.getElementById("plusBtn");

const locateBtn = document.getElementById("locateBtn");

const gpsStatus = document.getElementById("gpsStatus");

const gpsMessage = document.getElementById("gpsMessage");

const gpsDot = document.getElementById("gpsDot");

const latitude = document.getElementById("latitude");

const longitude = document.getElementById("longitude");

const details = document.getElementById("details");

const characterCount = document.getElementById("characterCount");

const broadcastBtn = document.getElementById("broadcastBtn");

const successScreen = document.getElementById("successScreen");

const broadcastId = document.getElementById("broadcastId");

/* =========================================
   EMERGENCY TYPE
========================================= */

emergencyCards.forEach((card) => {
  card.addEventListener("click", () => {
    emergencyCards.forEach((item) => {
      item.classList.remove("active");
    });

    card.classList.add("active");

    state.emergencyType = card.dataset.type;
  });
});

/* =========================================
   PRIORITY
========================================= */

priorityButtons.forEach((button) => {
  button.addEventListener("click", () => {
    priorityButtons.forEach((item) => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    state.priority = Number(button.dataset.priority);
  });
});

/* =========================================
   PEOPLE COUNTER
========================================= */

plusBtn.addEventListener("click", () => {
  if (state.victims < 100) {
    state.victims++;

    updatePeople();
  }
});

minusBtn.addEventListener("click", () => {
  if (state.victims > 1) {
    state.victims--;

    updatePeople();
  }
});

function updatePeople() {
  peopleValue.textContent = state.victims;
}

/* =========================================
   CHARACTER COUNTER
========================================= */

details.addEventListener("input", () => {
  characterCount.textContent = details.value.length;
});

/* =========================================
   GEOLOCATION
========================================= */

locateBtn.addEventListener("click", getLocation);

function getLocation() {
  if (!navigator.geolocation) {
    showGpsError("GPS is not supported by this browser.");

    return;
  }

  gpsStatus.textContent = "Acquiring location...";

  gpsMessage.textContent = "Please allow location access";

  gpsDot.classList.remove("active");

  locateBtn.disabled = true;

  locateBtn.style.opacity = "0.5";

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const coords = position.coords;

      state.latitude = coords.latitude;

      state.longitude = coords.longitude;

      state.locationAccuracy = coords.accuracy;

      latitude.textContent = state.latitude.toFixed(6);

      longitude.textContent = state.longitude.toFixed(6);

      gpsStatus.textContent = "Location acquired";

      gpsMessage.textContent = `Accuracy ±${Math.round(
        state.locationAccuracy,
      )} meters`;

      gpsDot.classList.add("active");

      locateBtn.disabled = false;

      locateBtn.style.opacity = "1";
    },

    (error) => {
      console.log("GPS error:", error);

      showGpsError("Unable to acquire GPS. Enter your location in details.");
    },

    {
      enableHighAccuracy: true,

      timeout: 5000,

      maximumAge: 0,
    },
  );
}

/* =========================================
   GPS ERROR
========================================= */

function showGpsError(message) {
  gpsStatus.textContent = "Location unavailable";

  gpsMessage.textContent = message;

  gpsDot.classList.remove("active");

  locateBtn.disabled = false;

  locateBtn.style.opacity = "1";
}

/* =========================================
   GENERATE BROADCAST ID
========================================= */

function generateBroadcastId() {
  const random = Math.floor(100000 + Math.random() * 900000);

  return `RR-${random}`;
}

/* =========================================
   SUBMIT SOS
========================================= */

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  /* -------------------------------------
       Validate location
    ------------------------------------- */

  if (state.latitude === null || state.longitude === null) {
    const confirmWithoutGps = confirm(
      "GPS location has not been acquired.\n\n" +
        "You can still broadcast the SOS. " +
        "Please make sure your landmark/location details are provided.",
    );

    if (!confirmWithoutGps) {
      return;
    }
  }

  /* -------------------------------------
       Prepare data
    ------------------------------------- */

  const sosData = {
    id: Date.now(),

    type: state.emergencyType,

    priority: state.priority,

    victims: state.victims,

    lat: state.latitude,

    lon: state.longitude,

    details: details.value.trim(),

    timestamp: new Date().toISOString(),
  };

  /* -------------------------------------
       Loading UI
    ------------------------------------- */

  broadcastBtn.classList.add("loading");

  broadcastBtn.disabled = true;

  try {
    /*
     * IMPORTANT:
     *
     * This endpoint must match
     * your ESP32 firmware.
     */

    const response = await fetch("/submit-sos", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(sosData),
    });

    if (!response.ok) {
      throw new Error("ESP32 rejected SOS request");
    }

    let result = null;

    try {
      result = await response.json();
    } catch {
      /*
       * ESP32 may return
       * an empty response.
       */
    }

    const id = result?.id || generateBroadcastId();

    showSuccess(id);
  } catch (error) {
    console.error(error);

    /*
     * During development,
     * this helps test the UI even
     * before ESP32 integration.
     */

    const useDemo = confirm(
      "ESP32 connection failed.\n\n" +
        "Do you want to simulate a successful broadcast?",
    );

    if (useDemo) {
      showSuccess(generateBroadcastId());
    } else {
      alert(
        "SOS could not be sent.\n\n" +
          "Make sure you are connected to the RavenRescue Wi-Fi network.",
      );
    }
  }

  broadcastBtn.classList.remove("loading");

  broadcastBtn.disabled = false;
});

/* =========================================
   SUCCESS SCREEN
========================================= */

function showSuccess(id) {
  broadcastId.textContent = id;

  form.style.display = "none";

  successScreen.classList.add("visible");

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}

/* =========================================
   INITIAL LOCATION ATTEMPT
========================================= */

window.addEventListener("load", () => {
  /*
   * Don't automatically request GPS.
   *
   * The user gets a clear
   * "Locate Me" action instead.
   */

  console.log("RavenRescue SOS ready.");
});
