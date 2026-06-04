// Initialize Map
// Default to Hyderabad as centered in our seed data
const map = L.map('map').setView([17.40, 78.45], 11);

// Dark Mode Tile Layer
// Base Layers
const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
});

const darkLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
});

// Default to Standard OSM as requested
osmLayer.addTo(map);

// Add Layer Control
const baseMaps = {
    "Standard (OpenStreetMap)": osmLayer,
    "Dark Mode": darkLayer
};
L.control.layers(baseMaps).addTo(map);

// State
let locations = [];
let fleets = []; // Add fleets to state
let markers = {};
let currentRouteLine = null;
let originMarker = null;
let destMarker = null;

// Icons
const warehouseIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const disasterIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// Fetch Data
async function initDashboard() {
    await fetchLocations();
    await fetchResources();
    await fetchFleets();
    await fetchAlerts();
    await fetchNeeds();

    // Auto-refresh data every 3 seconds to reflect status changes Live
    setInterval(() => {
        if (!isOffline) {
            fetchFleets();
            fetchNeeds();
            fetchAlerts();
        }
    }, 3000);
}

// Navigation Logic
const views = ['view-map', 'view-inventory', 'view-fleets', 'view-alerts', 'view-request', 'view-my-requests', 'view-needs', 'view-risk', 'view-sim'];
const navs = ['nav-map', 'nav-inventory', 'nav-fleets', 'nav-alerts', 'nav-request', 'nav-my-requests', 'nav-needs', 'nav-risk', 'nav-sim'];

function switchView(viewId) {
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    const target = document.getElementById(viewId);
    if (target) target.classList.remove('hidden');

    // Special Case: Show Sim Controls only on map view if active
    const simControls = document.getElementById('sim-controls');
    if (simControls) {
        if (viewId === 'view-map') {
            simControls.classList.remove('hidden');
        } else {
            simControls.classList.add('hidden');
        }
    }

    // Update Active Nav
    navs.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.parentElement.classList.remove('active');
    });

    // Auto-map nav ID
    const navId = viewId.replace('view-', 'nav-');
    if (navId) {
        const navEl = document.getElementById(navId);
        if (navEl) navEl.parentElement.classList.add('active');
    }
}

// Event Listeners for Nav
function addNavListener(id, view) {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('click', (e) => { e.preventDefault(); switchView(view); });
    }
}

addNavListener('nav-map', 'view-map');
addNavListener('nav-inventory', 'view-inventory');
addNavListener('nav-fleets', 'view-fleets');
addNavListener('nav-alerts', 'view-alerts');
addNavListener('nav-request', 'view-request'); // Victim
addNavListener('nav-needs', 'view-needs'); // Donor
addNavListener('nav-risk', 'view-risk');
addNavListener('nav-sim', 'view-sim');
addNavListener('nav-request', 'view-request'); // Victim: Post Request
addNavListener('nav-my-requests', 'view-my-requests'); // Victim: My List

async function fetchLocations() {
    try {
        const response = await fetch('/api/locations');
        locations = await response.json();

        locations.forEach(loc => {
            // Add Marker
            const icon = loc.type === 'warehouse' ? warehouseIcon : disasterIcon;
            const marker = L.marker([loc.latitude, loc.longitude], { icon: icon })
                .addTo(map)
                .bindPopup(`<b>${loc.name}</b><br>Status: ${loc.status}<br>Elev: ${loc.elevation}m`);

            markers[loc.id] = marker;
        });

    } catch (e) {
        console.error("Error fetching locations:", e);
    }
}

async function fetchResources() {
    try {
        const response = await fetch('/api/resources');
        const resources = await response.json();

        // Populate Mini List (Sidebar)
        // Populate Mini List (Sidebar)
        const list = document.getElementById('resource-list-mini');
        if (list) {
            list.innerHTML = '';
        }

        // Populate Full Table (Inventory View)
        const tableBody = document.getElementById('inventory-table-body');
        if (tableBody) {
            tableBody.innerHTML = '';
        }

        resources.forEach(res => {
            // Mini List
            if (list) {
                const li = document.createElement('li');
                li.innerHTML = `${res.name} <span class="qty">${res.quantity}</span>`;
                list.appendChild(li);
            }

            // Full Table
            if (tableBody) {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${res.name}</td>
                    <td>${res.category}</td>
                    <td>${res.quantity}</td>
                    <td>${res.location_id}</td>
                `;
                tableBody.appendChild(tr);
            }
        });

    } catch (e) {
        console.error("Error fetching resources:", e);
    }
}

async function fetchFleets() {
    try {
        const response = await fetch('/api/fleets');
        fleets = await response.json(); // Use global variable
        const grid = document.getElementById('fleet-grid');
        grid.innerHTML = '';

        fleets.forEach(fleet => {
            // Parse capabilities
            const caps = fleet.capabilities ? fleet.capabilities.split(',') : [];
            const capBadges = caps.map(c => `<span style="font-size:0.7rem; background:#30363d; padding:2px 6px; border-radius:4px; margin-right:4px;">${c}</span>`).join('');

            const verifyBadge = fleet.is_verified ? '✅ Verified' : '⚠️ Unverified';

            const card = document.createElement('div');
            card.className = 'fleet-card';
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between;">
                    <h4>${fleet.vehicle_id}</h4>
                    <span style="font-size:0.75rem;">${verifyBadge}</span>
                </div>
                <p>Type: ${fleet.type.toUpperCase()}</p>
                <div style="margin: 5px 0;">${capBadges}</div>
                <p>Capacity: ${fleet.capacity_kg} kg</p>
                <span class="fleet-status status-${fleet.status}">${fleet.status}</span>
            `;
            grid.appendChild(card);
        });
    } catch (e) {
        console.error("Error fetching fleets:", e);
    }
}

async function fetchAlerts() {
    try {
        const response = await fetch('/api/alerts');
        const alerts = await response.json();
        const list = document.getElementById('alert-feed');
        list.innerHTML = '';

        alerts.forEach(alert => {
            const item = document.createElement('li');
            item.className = `alert-item alert-${alert.severity}`;
            item.innerHTML = `
                <div>${alert.message}</div>
                <div class="alert-time">${alert.timestamp}</div>
            `;
            list.appendChild(item);
        });

    } catch (e) {
        console.error("Error fetching alerts:", e);
    }
}

async function fetchNeeds() {
    try {
        const response = await fetch('/api/needs');
        const needs = await response.json();

        // Populate Donor Feed
        const donorFeed = document.getElementById('donor-needs-feed');
        if (donorFeed) {
            donorFeed.innerHTML = '';
            needs.forEach(need => {
                if (need.status === 'pending') {
                    const item = document.createElement('li');
                    item.className = 'alert-item need-item';
                    const displayName = need.victim_name ? `${need.victim_name} (${need.requester})` : need.requester;
                    item.innerHTML = `
                        <div class="need-header">
                            <div>
                                <div style="font-size: 1.1rem; font-weight: bold; color: #ffcccc;">${displayName}</div>
                                <div style="font-size: 0.9rem; color: #ccc;">Needs: <strong style="color:white;">${need.item}</strong> (Qty: ${need.quantity})</div>
                            </div>
                            <span class="alert-time">${need.timestamp}</span>
                        </div>
                        <div style="width: 100%; font-size: 0.85rem; color: #fff; margin-top:6px; padding: 6px; background: rgba(88, 166, 255, 0.1); border-left: 3px solid #58a6ff; border-radius: 3px;">
                            <b>📍 Exact Location:</b> <span style="color: #58a6ff;">${need.location || 'Not provided'}</span>
                            ${need.lat ? `<a href="#" onclick="map.flyTo([${need.lat}, ${need.lng}], 15); return false;" style="color: #58a6ff; margin-left: 8px; text-decoration: underline;">(View on Map)</a>` : ''}
                        </div>
                        <div class="need-actions">
                            <button class="btn btn-small btn-success" onclick="openAssignModal(${need.id}, '${need.item}', '${need.location || 'Not provided'}')">Assign Fleet</button>
                        </div>
                    `;
                    donorFeed.appendChild(item);
                }
            });
            if (donorFeed.children.length === 0) {
                donorFeed.innerHTML = '<p style="color: grey; text-align:center;">No pending requests.</p>';
            }
        }

        // Populate Victim List
        const myFeed = document.getElementById('my-needs-list');
        if (myFeed) {
            myFeed.innerHTML = '';
            needs.forEach(need => {
                if (need.requester === currentUser) {
                    const item = document.createElement('li');
                    item.className = 'alert-item need-item';

                    let statusColor = '#d29922'; // pending
                    let actionHtml = '';

                    if (need.status === 'fulfilled') statusColor = '#800000'; // maroon
                    if (need.status === 'pledged') {
                        statusColor = '#cc0000'; // dark red
                        actionHtml = `<div style="margin-top:5px;"><button class="btn btn-small btn-success" onclick="confirmReceived(${need.id})">Confirm Received</button></div>`;
                    }

                    item.innerHTML = `
                        <div class="need-header">
                            <strong>${need.item} (Qty: ${need.quantity})</strong>
                            <span class="alert-time">${need.timestamp}</span>
                        </div>
                        <div style="font-size: 0.8rem; color: #ccc; margin-top: 5px;">
                            📍 ${need.location || 'Unknown'}
                            ${need.lat ? `<span style="color:gray;">(${need.lat.toFixed(4)}, ${need.lng.toFixed(4)})</span>` : ''}
                        </div>
                        <div style="margin-top: 5px;">Status: <span style="color:${statusColor}; text-transform: capitalize;">${need.status}</span></div>
                        ${actionHtml}
                    `;
                    myFeed.appendChild(item);
                }
            });
        }

    } catch (e) {
        console.error("Error fetching needs:", e);
    }
}

// --- Fleet Assignment Logic ---
let currentNeedId = null;

function openAssignModal(needId, description, location) {
    currentNeedId = needId;
    const modal = document.getElementById('assign-fleet-modal');
    if (modal) {
        modal.classList.remove('hidden');
        document.getElementById('assign-need-summary').innerHTML = `Request: <strong>${description}</strong><br>Location: 📍 ${location}`;
        renderFleetSelection();
    }
}

function renderFleetSelection() {
    const container = document.getElementById('fleet-select-container');
    container.innerHTML = '';

    // Filter for available fleets
    const available = fleets.filter(f => f.status === 'idle');

    available.forEach(fleet => {
        const card = document.createElement('div');
        card.className = 'fleet-card';
        card.style.border = '1px solid #30363d';
        card.style.cursor = 'pointer';
        card.style.transition = '0.2s';
        card.style.padding = '10px';
        card.style.marginBottom = '0'; // Override fleet-card margin if needed

        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${fleet.type.toUpperCase()} (${fleet.vehicle_id})</strong>
                <span style="font-size:0.7rem; background:#238636; padding:2px 5px; border-radius:4px; color:white;">Available</span>
            </div>
            <p style="font-size:0.8rem; margin:5px 0;">Capacity: ${fleet.capacity_kg}kg | Caps: ${fleet.capabilities}</p>
        `;

        card.onclick = () => assignFleet(fleet.vehicle_id);

        // Hover effect manual since it is dynamic
        card.onmouseover = () => card.style.background = 'rgba(255, 255, 255, 0.05)';
        card.onmouseout = () => card.style.background = '';

        container.appendChild(card);
    });

    if (available.length === 0) {
        container.innerHTML = '<p style="color:#8b949e; text-align:center;">No idle fleets available.</p>';
    }
}

async function assignFleet(vehicleId) {
    if (!currentNeedId) return;

    if (!confirm(`Assign ${vehicleId} to this request?`)) return;

    try {
        const res = await fetch(`/api/needs/${currentNeedId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'pledged', vehicle_id: vehicleId })
        });

        if (res.ok) {
            alert(`Fleet ${vehicleId} dispatched!`);
            document.getElementById('assign-fleet-modal').classList.add('hidden');
            fetchNeeds();
            fetchFleets(); // Refresh fleet status
        }
    } catch (e) {
        console.error(e);
        alert("Assignment failed");
    }
}

// Close Modal Listener
const cancelAssignBtn = document.getElementById('cancel-assign-modal');
if (cancelAssignBtn) {
    cancelAssignBtn.addEventListener('click', () => {
        document.getElementById('assign-fleet-modal').classList.add('hidden');
    });
}

async function confirmReceived(id) {
    try {
        const res = await fetch(`/api/needs/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'fulfilled' })
        });
        if (res.ok) {
            alert("Status updated to Fulfilled!");
            fetchNeeds();
        }
    } catch (e) { console.error(e); }
}

// Route Optimization
// Route Optimization
// Route Optimization
// --- Auto-pan Logic for Dropdowns ---
// Place this OUTSIDE the click handler so it initializes on load
const originSelect = document.getElementById('origin-select');
const destSelect = document.getElementById('dest-select');

if (originSelect && destSelect) {
    originSelect.addEventListener('change', () => {
        const val = originSelect.value;
        if (val) {
            const [lat, lng] = val.split(',').map(Number);
            map.flyTo([lat, lng], 14, { duration: 1.5 });
            if (originMarker) map.removeLayer(originMarker);
            originMarker = L.marker([lat, lng]).addTo(map).bindPopup("Selected Origin").openPopup();
        }
    });

    destSelect.addEventListener('change', () => {
        const val = destSelect.value;
        if (val) {
            const [lat, lng] = val.split(',').map(Number);
            map.flyTo([lat, lng], 14, { duration: 1.5 });
            if (destMarker) map.removeLayer(destMarker);
            destMarker = L.marker([lat, lng]).addTo(map).bindPopup("Selected Destination").openPopup();
        }
    });
}

// --- Route Optimization Button ---
document.getElementById('calculate-route-btn').addEventListener('click', async () => {
    const originVal = originSelect.value;
    const destVal = destSelect.value;

    if (!originVal || !destVal) {

        alert("Please select both origin and destination from the dropdowns.");
        return;
    }

    // Parse coordinates from value "lat,lng"
    const [startLat, startLng] = originVal.split(',').map(Number);
    const [endLat, endLng] = destVal.split(',').map(Number);

    const originName = originSelect.options[originSelect.selectedIndex].text;
    const destName = destSelect.options[destSelect.selectedIndex].text;

    // Button Loading State
    const btn = document.getElementById('calculate-route-btn');
    const originalText = btn.textContent;
    btn.textContent = "Calculating...";
    btn.disabled = true;

    // ---------------------------------------------------------
    // CLIENT-SIDE ROUTING (Reliable)
    // ---------------------------------------------------------
    const routerUrl = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;

    try {
        // 1. Fetch Route Geometry from OSRM
        const res = await fetch(routerUrl);
        const routeData = await res.json();

        if (routeData.code !== 'Ok' || !routeData.routes || routeData.routes.length === 0) {
            alert("Could not find a route between these locations.");
            btn.textContent = originalText;
            btn.disabled = false;
            return;
        }

        const route = routeData.routes[0];
        const distanceKm = (route.distance / 1000).toFixed(2);
        // const durationMins = Math.round(route.duration / 60); // Not shown in UI currently

        // 2. Draw Route on Map
        if (currentRouteLine) {
            map.removeLayer(currentRouteLine);
        }

        // GeoJSON coordinates are [lng, lat], Leaflet needs [lat, lng]
        const latlngs = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);

        currentRouteLine = L.polyline(latlngs, {
            color: '#00ccff', // Bright Cyan for visibility
            weight: 6,
            opacity: 0.8,
            lineJoin: 'round'
        }).addTo(map);

        map.fitBounds(currentRouteLine.getBounds(), { padding: [50, 50] });

        // 3. Mark Start/End visually if not already marked
        if (originMarker) map.removeLayer(originMarker);
        if (destMarker) map.removeLayer(destMarker);

        originMarker = L.marker([startLat, startLng]).addTo(map).bindPopup(`<b>Start:</b> ${originName}`);
        destMarker = L.marker([endLat, endLng]).addTo(map).bindPopup(`<b>End:</b> ${destName}`);

        // 4. Get Risk Assessment from Backend
        // We still check with our server to see if the area is "Safe"
        const riskPayload = {
            start_lat: startLat, start_lng: startLng,
            end_lat: endLat, end_lng: endLng
        };

        const riskRes = await fetch('/api/route/optimize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(riskPayload)
        });

        const riskData = await riskRes.json();

        // 5. Update UI
        document.getElementById('route-result').classList.remove('hidden');
        document.getElementById('dist-val').textContent = distanceKm;

        const riskEl = document.getElementById('risk-val');
        riskEl.textContent = riskData.risk_level;

        // Color coding
        if (riskData.risk_level === 'High' || riskData.risk_level === 'Critical') {
            riskEl.style.color = '#ff4d4d'; // Red
            currentRouteLine.setStyle({ color: '#ff4d4d' }); // Turn route red if risky
        } else {
            riskEl.style.color = '#238636'; // Green
        }

        document.getElementById('route-status-val').textContent = riskData.route_status;

    } catch (e) {
        console.error("Routing Error:", e);
        alert("Failed to calculate route: " + e.message);
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
});

// --- Map Selection Logic ---
let pickingMode = null; // 'origin' or 'dest'

function setPickingMode(mode) {
    pickingMode = mode;
    // Ensure we are on the map view
    switchView('view-map');

    const mapEl = document.getElementById('map');
    if (mode) {
        mapEl.style.cursor = 'crosshair';
        alert(`Click on the map to set ${mode.toUpperCase()} location.`);
    } else {
        mapEl.style.cursor = '';
    }
}

// Add Map Click Listener
map.on('click', function (e) {
    if (pickingMode) {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;

        if (pickingMode === 'origin') {
            document.getElementById('origin-lat').value = lat;
            document.getElementById('origin-lng').value = lng;
            document.getElementById('origin-input').value = `Map Pick: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

            if (originMarker) map.removeLayer(originMarker);
            originMarker = L.marker([lat, lng]).addTo(map).bindPopup("Start Point").openPopup();
        } else if (pickingMode === 'dest') {
            document.getElementById('dest-lat').value = lat;
            document.getElementById('dest-lng').value = lng;
            document.getElementById('destination-input').value = `Map Pick: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

            if (destMarker) map.removeLayer(destMarker);
            destMarker = L.marker([lat, lng]).addTo(map).bindPopup("End Point").openPopup();
        }

        setPickingMode(null); // Exit picking mode
    }
});

// Incident Reporting (Modal Logic)
const modal = document.getElementById('incident-modal');
document.getElementById('add-incident-btn').addEventListener('click', () => {
    modal.classList.remove('hidden');
});

document.getElementById('cancel-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
});

document.getElementById('submit-incident').addEventListener('click', async () => {
    const msgInput = document.getElementById('incident-message');
    const severityInput = document.getElementById('incident-severity');

    if (!msgInput.value.trim()) {
        alert("Please enter a description.");
        return;
    }

    const btn = document.getElementById('submit-incident');
    btn.textContent = "Submitting...";
    btn.disabled = true;

    try {
        const response = await fetch('/api/alerts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: msgInput.value,
                severity: severityInput.value
            })
        });

        if (response.ok) {
            msgInput.value = ''; // Reset
            modal.classList.add('hidden');
            await fetchAlerts(); // Refresh Feed
            switchView('view-alerts'); // Switch to alerts view to see it
        } else {
            alert("Failed to submit report.");
        }
    } catch (e) {
        console.error("Error submitting incident:", e);
        alert("Error submitting incident.");
    } finally {
        btn.textContent = "Submit Report";
        btn.disabled = false;
    }
});

// Submit Need (Victim)
const submitNeedBtn = document.getElementById('submit-need-btn');
if (submitNeedBtn) {
    submitNeedBtn.addEventListener('click', async () => {
        const name = document.getElementById('need-name').value.trim();
        const item = document.getElementById('need-item').value.trim();
        const qty = document.getElementById('need-quantity').value.trim();
        let locationVal = document.getElementById('req-location-input').value.trim();
        const lat = document.getElementById('need-lat').value;
        const lng = document.getElementById('need-lng').value;

        // Validate all required fields
        if (!name || name === '') {
            alert("Please enter your name.");
            document.getElementById('need-name').focus();
            return;
        }

        if (!item || item === '') {
            alert("Please enter an item name.");
            document.getElementById('need-item').focus();
            return;
        }

        if (!qty || qty === '' || isNaN(qty) || parseInt(qty) <= 0) {
            alert("Please enter a valid quantity (greater than 0).");
            document.getElementById('need-quantity').focus();
            return;
        }

        // Check if location is provided (either text or GPS coordinates)
        // Debug
        console.log("Validating Location:", locationVal, "Lat:", lat, "Lng:", lng);

        if ((!locationVal || locationVal === '') && (!lat || !lng)) {
            alert("Please enter your location or click the GPS button to get your current location.");
            document.getElementById('req-location-input').focus();
            return;
        }

        // If GPS coordinates are available but location text is missing, use GPS format
        if ((!locationVal || locationVal === '') && lat && lng) {
            locationVal = `GPS: ${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}`;
            document.getElementById('req-location-input').value = locationVal;
        } else if (!locationVal || locationVal === '') {
            locationVal = 'Not Provided';
        }

        // Prepare data for submission
        const requestData = {
            victim_name: name,
            item: item,
            quantity: parseInt(qty), // Ensure it's a number
            location: locationVal,
            lat: lat ? parseFloat(lat) : null,
            lng: lng ? parseFloat(lng) : null
            // requester is automatically set from session on the backend
        };

        console.log("Submitting request:", requestData);

        // Offline Handling
        if (isOffline) {
            offlineQueue.push(requestData);
            alert("⚠️ Offline Mode: Request saved locally.\nIt will be synced automatically when you go Online.");

            // Reset Form manually since we don't hit the success block
            document.getElementById('need-item').value = '';
            document.getElementById('need-name').value = '';
            document.getElementById('need-quantity').value = '';
            document.getElementById('req-location-input').value = '';
            return;
        }

        try {
            const response = await fetch('/api/needs', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });

            if (response.ok) {
                alert("Request Posted Successfully!");
                // Clear all form fields
                document.getElementById('need-item').value = '';
                document.getElementById('need-quantity').value = '';
                document.getElementById('req-location-input').value = '';
                document.getElementById('need-lat').value = '';
                document.getElementById('need-lng').value = '';
                document.getElementById('gps-status').textContent = '';
                // Refresh needs list immediately
                await fetchNeeds();
                // If on donor side in another tab, they would need to refresh or we need polling. 
                // For now, this user will see it in 'My Requests'
            } else {
                const errData = await response.json();
                console.error("Error response:", errData);
                alert("Failed: " + (errData.error || response.statusText));
            }
        } catch (e) {
            console.error("Error posting need:", e);
            alert("Error: " + e.message);
        }
    });
}


async function fetchRiskData() {
    try {
        const response = await fetch('/api/risk/data');
        const data = await response.json();
        const grid = document.getElementById('risk-grid');
        grid.innerHTML = '';

        data.forEach(item => {
            const isBreached = item.status === 'breached';
            const statusColor = isBreached ? '#ff1a1a' : '#800000';

            const card = document.createElement('div');
            card.className = 'fleet-card'; // Reuse style
            card.innerHTML = `
                <h4>${item.parameter}</h4>
                <div style="font-size: 2rem; font-weight:bold; color: ${statusColor}; margin: 10px 0;">
                    ${item.value} <span style="font-size:1rem; color: #8b949e;">${item.unit}</span>
                </div>
                <p>Threshold: ${item.threshold} ${item.unit}</p>
                <p>Status: <b style="color:${statusColor}">${item.status.toUpperCase()}</b></p>
                <div style="font-size:0.8rem; margin-top:5px; color:#8b949e;">Last Updated: ${item.timestamp}</div>
            `;
            grid.appendChild(card);
        });
    } catch (e) {
        console.error("Error fetching risk data:", e);
    }
}

// --- Weather Logic ---
// Replace with your actual OpenWeatherMap API Key
const WEATHER_API_KEY = 'b9e6671b6fd5d39ca73e37911b89f163';

async function fetchWeather() {
    const lat = 17.4065; // Hyderabad (Default)
    const lon = 78.4772;

    // Attempt to get user location
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
            getWeatherData(pos.coords.latitude, pos.coords.longitude);
        }, () => {
            getWeatherData(lat, lon); // Fallback
        });
    } else {
        getWeatherData(lat, lon);
    }
}

async function getWeatherData(lat, lon) {
    const iconEl = document.getElementById('weather-icon');
    const tempEl = document.getElementById('weather-temp');
    const descEl = document.getElementById('weather-desc');

    // Check if key is placeholder
    if (WEATHER_API_KEY === 'YOUR_API_KEY_HERE') {
        // Mock Data for Demo
        iconEl.textContent = '🌤️';
        tempEl.textContent = '28°C';
        descEl.textContent = 'Sunny (Demo)';
        return;
    }

    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${WEATHER_API_KEY}`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.cod === 200) {
            tempEl.textContent = `${Math.round(data.main.temp)}°C`;
            descEl.textContent = data.weather[0].main;

            // Map icons
            const weatherId = data.weather[0].id;
            let icon = '☁️';
            if (weatherId === 800) icon = '☀️';
            else if (weatherId >= 200 && weatherId < 300) icon = '⚡';
            else if (weatherId >= 300 && weatherId < 600) icon = '🌧️';
            else if (weatherId >= 600 && weatherId < 700) icon = '❄️';

            iconEl.textContent = icon;
        } else {
            descEl.textContent = 'N/A';
        }
    } catch (e) {
        console.error("Weather fetch failed:", e);
        descEl.textContent = 'Offline';
    }
}

// Simulation Logic
const btnRunSim = document.getElementById('btn-run-sim');
if (btnRunSim) {
    btnRunSim.addEventListener('click', async () => {
        btnRunSim.textContent = "Analyzing Terrain Model...";
        btnRunSim.disabled = true;

        try {
            const res = await fetch('/api/risk/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}) // No params for MVP demo
            });
            const data = await res.json();

            // Draw Polygons
            data.zones.forEach(zone => {
                L.circle([zone.lat, zone.lng], {
                    color: zone.color,
                    fillColor: zone.color,
                    fillOpacity: 0.3,
                    radius: zone.radius
                }).addTo(map).bindPopup(`<b>${zone.risk} Risk Zone</b><br>Slope > 30 deg`);
            });

            document.getElementById('sim-legend').classList.remove('hidden');
            alert(data.message);

        } catch (e) {
            console.error(e);
            alert("Simulation failed.");
        } finally {
            btnRunSim.textContent = "Run Analysis";
            btnRunSim.disabled = false;
        }
    });
}

// Offline Mode Toggle
let isOffline = false;
let offlineQueue = [];

const netStatus = document.getElementById('network-status');
if (netStatus) {
    netStatus.addEventListener('click', async () => {
        isOffline = !isOffline;
        if (isOffline) {
            netStatus.innerHTML = '📡 Offline (Mesh Mode)';
            netStatus.style.borderColor = '#da3633';
            netStatus.style.color = '#da3633';
            netStatus.style.background = 'rgba(218, 54, 51, 0.2)';
            alert("Switched to Offline Mesh Mode. Requests will be saved locally.");
        } else {
            netStatus.innerHTML = '🟢 Online';
            netStatus.style.borderColor = '#800000';
            netStatus.style.color = '#ff4d4d';
            netStatus.style.background = 'rgba(128, 0, 0, 0.2)';

            // Sync Logic
            if (offlineQueue.length > 0) {
                const count = offlineQueue.length;
                alert(`Reconnected! Syncing ${count} pending requests...`);

                let synced = 0;
                for (const req of offlineQueue) {
                    try {
                        await fetch('/api/needs', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(req)
                        });
                        synced++;
                    } catch (e) {
                        console.error("Sync failed:", e);
                    }
                }
                offlineQueue = []; // Clear queue
                alert(`Successfully synced ${synced}/${count} requests.`);
                fetchNeeds(); // Refresh feed
            } else {
                alert("Reconnected to Cloud Server.");
            }
        }
    });
}


// GPS Button Logic - Use event delegation to handle button clicks
// This works even if the button is in a hidden view
document.addEventListener('click', function (e) {
    // 1. Check for Request Aid GPS Button
    const gpsBtn = e.target.closest('#get-location-btn');
    // 2. Check for Route Planning Origin GPS Button
    const originGpsBtn = e.target.closest('#origin-gps-btn');
    // 3. Check for Route Planning Destination GPS Button
    const destGpsBtn = e.target.closest('#dest-gps-btn');

    // --- GENERIC GPS HANDLER ---
    if (gpsBtn || originGpsBtn || destGpsBtn) {
        console.log("GPS button clicked via delegation!");
        e.preventDefault();
        e.stopPropagation();

        const btn = gpsBtn || originGpsBtn || destGpsBtn;

        // Define targets based on which button was clicked
        let latId, lngId, inputId, statusId;

        if (gpsBtn) {
            latId = 'need-lat'; lngId = 'need-lng'; inputId = 'req-location-input'; statusId = 'gps-status';
        } else if (originGpsBtn) {
            latId = 'origin-lat'; lngId = 'origin-lng'; inputId = 'origin-input';
        } else if (destGpsBtn) {
            latId = 'dest-lat'; lngId = 'dest-lng'; inputId = 'destination-input';
        }

        const originalText = btn.textContent;
        const status = statusId ? document.getElementById(statusId) : null;

        // Visual Feedback
        btn.disabled = true;
        btn.textContent = "⏳";
        btn.style.opacity = "0.7";
        if (status) {
            status.textContent = "Requesting location access...";
            status.style.color = "orange";
        }

        if (!navigator.geolocation) {
            alert("Geolocation not supported.");
            btn.textContent = originalText;
            btn.disabled = false;
            btn.style.opacity = "1";
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                // Update Fields
                if (document.getElementById(latId)) document.getElementById(latId).value = lat;
                if (document.getElementById(lngId)) document.getElementById(lngId).value = lng;

                const locText = `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
                if (document.getElementById(inputId)) document.getElementById(inputId).value = locText;

                // Reset Button
                btn.disabled = false;
                btn.textContent = originalText + " ✓"; // Temporary checkmark
                setTimeout(() => btn.textContent = originalText, 2000);
                btn.style.opacity = "1";

                if (status) {
                    status.textContent = `✓ Captured: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
                    status.style.color = "#238636";
                }
            },
            (error) => {
                console.error(error);
                btn.disabled = false;
                btn.textContent = originalText;
                btn.style.opacity = "1";
                alert("Location Error: " + error.message);
                if (status) status.textContent = "Error: " + error.message;
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        return; // Stop processing
    }

    // --- MAP PICKING BUTTONS ---
    const originMapBtn = e.target.closest('#origin-map-btn');
    const destMapBtn = e.target.closest('#dest-map-btn');

    if (originMapBtn) {
        setPickingMode('origin');
    } else if (destMapBtn) {
        setPickingMode('dest');
    }
});

// Start
// Start
// Start
async function init() {
    // Debug: Log current user info
    console.log('Current User:', currentUser);
    console.log('Current Role:', currentRole);

    // UI Handlers handled by Event Delegation now

    await fetchLocations(); // Legacy, but might be needed for markers
    await fetchResources();
    await fetchFleets();
    await fetchAlerts();
    await fetchNeeds();
    await fetchRiskData();

    // Fetch Weather
    fetchWeather();

    // Auto-refresh Needs/Alerts every 10 seconds for real-time collaboration
    setInterval(() => {
        if (!isOffline) {
            fetchNeeds();
            fetchAlerts();
        }
    }, 10000);

    // Default View
    switchView('view-map');
}

init();
