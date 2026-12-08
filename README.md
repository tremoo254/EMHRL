# EMHRL — Emergency Hospital Resource Locator (LifeRoute)

**EMHRL** is a web-based geospatial platform designed to help patients, first responders, and dispatchers quickly locate nearby healthcare facilities with real-time resource availability during emergencies.

## Key Features
* **Geospatial Proximity Search:** Finds the nearest hospitals based on user coordinates and search radius using PostGIS spatial queries.
* **Real-Time Resource Tracking:** Displays live availability of ICU beds, general beds, on-duty specialists, blood bank units, and ambulances.
* **Interactive Map Interface:** Visualizes hospital locations, capacity status, and distance/routing details on an interactive Leaflet.js map.
* **Hospital Admin Updates:** Allows authorized healthcare facilities to update their resource capacity in real time.

## Tech Stack
* **Backend:** Python, FastAPI, Uvicorn
* **Database:** PostgreSQL with PostGIS
* **Frontend:** HTML5, CSS3, JavaScript, Leaflet.js# EMHRL
Emergency Hospital Resource Locator (EMHRL / LifeRoute) — A geospatial web platform built with FastAPI, PostgreSQL/PostGIS, and Leaflet.js to locate nearby hospitals with real-time ICU bed, specialist, blood bank, and ambulance availability.
