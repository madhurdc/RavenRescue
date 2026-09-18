import { useState } from "react";

import Sidebar from "./components/layout/Sidebar";
import TopBar from "./components/layout/TopBar";

import Dashboard from "./pages/Dashboard";
import Incidents from "./pages/Incidents";
import MapPage from "./pages/Map";
import Network from "./pages/Network";
import Teams from "./pages/Teams";
import Statistics from "./pages/Statistics";
import Settings from "./pages/Settings";

import mockIncidents from "./data/mockIncidents";

function App() {
  // =========================================================
  // NAVIGATION
  // =========================================================

  const [activePage, setActivePage] = useState("overview");

  // =========================================================
  // GLOBAL RAVENRESCUE SETTINGS
  // =========================================================

  // Top-bar sound control
  const [soundAlerts, setSoundAlerts] = useState(true);

  // Interface
  const [darkTheme, setDarkTheme] = useState(true);
  const [compactCards, setCompactCards] = useState(false);

  // Alerts
  const [criticalAlerts, setCriticalAlerts] = useState(true);

  // Map
  const [showIncidents, setShowIncidents] = useState(true);
  const [showTeams, setShowTeams] = useState(true);
  const [showNodes, setShowNodes] = useState(true);

  // =========================================================
  // INCIDENT STATE
  // =========================================================

  const [incidents, setIncidents] = useState(mockIncidents);

  const [selectedIncident, setSelectedIncident] = useState(null);

  // =========================================================
  // ACTIVITY FEED
  // =========================================================

  const [activities, setActivities] = useState([
    {
      id: "ACT-001",
      type: "sos",
      message: "New SOS received from East Gate",
      incidentId: "RR-1425",
      time: "12:41:22",
    },
    {
      id: "ACT-002",
      type: "acknowledged",
      message: "RR-1424 acknowledged",
      incidentId: "RR-1424",
      time: "12:39:02",
    },
    {
      id: "ACT-003",
      type: "dispatched",
      message: "Response Team Alpha dispatched to RR-1423",
      incidentId: "RR-1423",
      time: "12:33:18",
    },
  ]);

  // =========================================================
  // ADD ACTIVITY
  // =========================================================

  const addActivity = (activity) => {
    setActivities((currentActivities) => [activity, ...currentActivities]);
  };

  // =========================================================
  // UPDATE INCIDENT STATUS
  // =========================================================

  const updateIncidentStatus = (incidentId, newStatus) => {
    const updateTime = new Date().toISOString();

    setIncidents((currentIncidents) => {
      return currentIncidents.map((incident) => {
        if (incident.id !== incidentId) {
          return incident;
        }

        return {
          ...incident,
          status: newStatus,
          updatedAt: updateTime,
        };
      });
    });

    setSelectedIncident((currentIncident) => {
      if (!currentIncident || currentIncident.id !== incidentId) {
        return currentIncident;
      }

      return {
        ...currentIncident,
        status: newStatus,
        updatedAt: updateTime,
      };
    });
  };

  // =========================================================
  // ACKNOWLEDGE INCIDENT
  // =========================================================

  const acknowledgeIncident = (incidentId) => {
    const incident = incidents.find((item) => item.id === incidentId);

    if (!incident) return;

    updateIncidentStatus(incidentId, "acknowledged");

    addActivity({
      id: `ACT-${Date.now()}`,
      type: "acknowledged",
      message: `${incident.id} acknowledged`,
      incidentId: incident.id,
      time: new Date().toLocaleTimeString(),
    });
  };

  // =========================================================
  // DISPATCH INCIDENT
  // =========================================================

  const dispatchIncident = (incidentId) => {
    const incident = incidents.find((item) => item.id === incidentId);

    if (!incident) return;

    updateIncidentStatus(incidentId, "dispatched");

    addActivity({
      id: `ACT-${Date.now()}`,
      type: "dispatched",
      message: `${incident.id} dispatched`,
      incidentId: incident.id,
      time: new Date().toLocaleTimeString(),
    });
  };

  // =========================================================
  // RESOLVE INCIDENT
  // =========================================================

  const resolveIncident = (incidentId) => {
    const incident = incidents.find((item) => item.id === incidentId);

    if (!incident) return;

    updateIncidentStatus(incidentId, "resolved");

    addActivity({
      id: `ACT-${Date.now()}`,
      type: "resolved",
      message: `${incident.id} resolved`,
      incidentId: incident.id,
      time: new Date().toLocaleTimeString(),
    });
  };

  // =========================================================
  // INCIDENT DRAWER
  // =========================================================

  const openIncident = (incident) => {
    setSelectedIncident(incident);
  };

  const closeIncident = () => {
    setSelectedIncident(null);
  };

  // =========================================================
  // GO TO INCIDENTS
  // =========================================================

  const goToIncidents = () => {
    setActivePage("incidents");
  };

  // =========================================================
  // PAGE RENDERING
  // =========================================================

  const renderPage = () => {
    switch (activePage) {
      // -----------------------------------------------------
      // INCIDENTS
      // -----------------------------------------------------

      case "incidents":
        return (
          <Incidents
            incidents={incidents}
            selectedIncident={selectedIncident}
            onOpenIncident={openIncident}
            onCloseIncident={closeIncident}
            onAcknowledge={acknowledgeIncident}
            onDispatch={dispatchIncident}
            onResolve={resolveIncident}
            // Global settings
            compactCards={compactCards}
            criticalAlerts={criticalAlerts}
          />
        );

      // -----------------------------------------------------
      // MAP
      // -----------------------------------------------------

      case "map":
        return (
          <MapPage
            incidents={incidents}
            // Map settings
            showIncidents={showIncidents}
            showTeams={showTeams}
            showNodes={showNodes}
          />
        );

      // -----------------------------------------------------
      // NETWORK
      // -----------------------------------------------------

      case "network":
        return <Network />;

      // -----------------------------------------------------
      // RESPONSE TEAMS
      // -----------------------------------------------------

      case "teams":
        return <Teams />;

      // -----------------------------------------------------
      // STATISTICS
      // -----------------------------------------------------

      case "statistics":
        return <Statistics incidents={incidents} />;

      // -----------------------------------------------------
      // SETTINGS
      // -----------------------------------------------------

      case "settings":
        return (
          <Settings
            darkTheme={darkTheme}
            setDarkTheme={setDarkTheme}
            compactCards={compactCards}
            setCompactCards={setCompactCards}
            soundAlerts={soundAlerts}
            setSoundAlerts={setSoundAlerts}
            criticalAlerts={criticalAlerts}
            setCriticalAlerts={setCriticalAlerts}
            showIncidents={showIncidents}
            setShowIncidents={setShowIncidents}
            showTeams={showTeams}
            setShowTeams={setShowTeams}
            showNodes={showNodes}
            setShowNodes={setShowNodes}
          />
        );

      // -----------------------------------------------------
      // OVERVIEW
      // -----------------------------------------------------

      case "overview":
      default:
        return (
          <Dashboard
            incidents={incidents}
            selectedIncident={selectedIncident}
            onOpenIncident={openIncident}
            onCloseIncident={closeIncident}
            onGoToIncidents={goToIncidents}
            activities={activities}
          />
        );
    }
  };

  // =========================================================
  // MAIN APPLICATION
  // =========================================================

  return (
    <div
      className={`min-h-screen flex overflow-hidden ${
        darkTheme
          ? "bg-[#070a0f] text-white"
          : "bg-gray-100 text-gray-900 raven-light-theme"
      }`}
      data-theme={darkTheme ? "dark" : "light"}
    >
      {/* SIDEBAR */}

      <Sidebar activePage={activePage} setActivePage={setActivePage} />

      {/* MAIN CONTENT */}

      <div className="flex-1 min-w-0 flex flex-col h-screen">
        {/* TOP BAR */}

        <TopBar soundEnabled={soundAlerts} setSoundEnabled={setSoundAlerts} />

        {/* CURRENT PAGE */}

        {renderPage()}
      </div>
    </div>
  );
}

export default App;
