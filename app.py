from flask import Flask, render_template, jsonify, request, session, redirect, url_for, flash, make_response
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import os
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
import urllib.request
import json


# Initialize App
app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "fallback_secret")
CORS(app)

# Database Config
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + \
    os.path.join(basedir, 'disaster_logistics.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# --- Models ---


class Location(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    # 'warehouse', 'disaster_zone', 'center'
    type = db.Column(db.String(50), nullable=False)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(50), default='accessible')
    elevation = db.Column(db.Float, default=0.0)  # Meters
    slope = db.Column(db.Float, default=0.0)  # Degrees

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'type': self.type,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'status': self.status,
            'elevation': self.elevation,
            'slope': self.slope
        }


class Resource(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(50), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    location_id = db.Column(db.Integer, db.ForeignKey(
        'location.id'), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'category': self.category,
            'quantity': self.quantity,
            'location_id': self.location_id
        }


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Need(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    item = db.Column(db.String(100), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    requester = db.Column(db.String(80), nullable=False)  # Logged-in username
    victim_name = db.Column(db.String(100), nullable=True)  # Manual name entry
    location = db.Column(db.String(200), nullable=True)
    lat = db.Column(db.Float, nullable=True)
    lng = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(20), default='pending')
    timestamp = db.Column(db.String(50), nullable=False)
    assigned_vehicle = db.Column(db.String(50), nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'item': self.item,
            'quantity': self.quantity,
            'requester': self.requester,
            'victim_name': self.victim_name,
            'location': self.location,
            'lat': self.lat,
            'lng': self.lng,
            'status': self.status,
            'timestamp': self.timestamp,
            'assigned_vehicle': self.assigned_vehicle
        }


class Fleet(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.String(50), unique=True, nullable=False)
    type = db.Column(db.String(50), nullable=False)
    status = db.Column(db.String(50), default='idle')
    capacity_kg = db.Column(db.Integer, nullable=False)
    capabilities = db.Column(db.String(200), nullable=True)
    is_verified = db.Column(db.Boolean, default=False)

    def to_dict(self):
        return {
            'id': self.id,
            'vehicle_id': self.vehicle_id,
            'type': self.type,
            'status': self.status,
            'capacity_kg': self.capacity_kg,
            'capabilities': self.capabilities,
            'is_verified': self.is_verified
        }


class Alert(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    message = db.Column(db.String(500), nullable=False)
    severity = db.Column(db.String(50), default='info')
    timestamp = db.Column(db.String(50), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'message': self.message,
            'severity': self.severity,
            'timestamp': self.timestamp
        }


class RiskData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    parameter = db.Column(db.String(100), nullable=False)
    # Changed to String for flexibility
    value = db.Column(db.String(50), nullable=False)
    unit = db.Column(db.String(20), nullable=False)
    threshold = db.Column(db.String(50), nullable=False)  # Changed to String
    status = db.Column(db.String(50), default='normal')
    timestamp = db.Column(db.String(50), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'parameter': self.parameter,
            'value': self.value,
            'unit': self.unit,
            'threshold': self.threshold,
            'status': self.status,
            'timestamp': self.timestamp
        }

# --- Routes ---


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        role = request.form.get('role', 'donor')

        user = User.query.filter_by(username=username, role=role).first()

        if user and user.check_password(password):
            session['user_id'] = user.id
            session['username'] = user.username
            session['role'] = user.role
            return redirect(url_for('dashboard'))
        else:
            flash('Invalid credentials or role mismatch', 'error')

    return render_template('login.html')


@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        role = request.form.get('role', 'donor')

        if User.query.filter_by(username=username).first():
            flash('Username already exists', 'error')
            return render_template('signup.html')

        user = User(username=username, role=role)
        user.set_password(password)
        db.session.add(user)
        db.session.commit()

        flash('Account created successfully! Please login.', 'success')
        return redirect(url_for('login'))

    return render_template('signup.html')


@app.route('/dashboard')
def dashboard():
    if 'user_id' not in session:
        return redirect(url_for('login'))

    return render_template('dashboard.html',
                           username=session.get('username'),
                           role=session.get('role'))


@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

# API Routes


@app.route('/api/locations', methods=['GET'])
def get_locations():
    locations = Location.query.all()
    return jsonify([l.to_dict() for l in locations])


@app.route('/api/resources', methods=['GET'])
def get_resources():
    resources = Resource.query.all()
    return jsonify([r.to_dict() for r in resources])


@app.route('/api/fleets', methods=['GET'])
def get_fleets():
    fleets = Fleet.query.all()
    return jsonify([f.to_dict() for f in fleets])


@app.route('/api/alerts', methods=['GET', 'POST'])
def handle_alerts():
    if request.method == 'POST':
        data = request.json
        alert = Alert(
            message=data.get('message'),
            severity=data.get('severity', 'info'),
            timestamp=datetime.now().strftime("%I:%M %p")
        )
        db.session.add(alert)
        db.session.commit()
        return jsonify(alert.to_dict()), 201

    alerts = Alert.query.all()
    alerts.reverse()
    return jsonify([a.to_dict() for a in alerts])

# API: Help Needs (Victim Posts, Donor Views)


@app.route('/api/needs', methods=['GET', 'POST'])
def handle_needs():
    if request.method == 'POST':
        try:
            # Post a need (Victim)
            # Get requester from session (logged-in user)
            if 'username' not in session:
                return jsonify({'error': 'You must be logged in to post a need'}), 401

            data = request.json
            print(f"DEBUG: Received Need Data: {data}")

            # Get and validate item
            item = data.get('item', '').strip() if data.get('item') else ''
            if not item:
                return jsonify({'error': 'Item name is required'}), 400

            # Get and validate quantity
            quantity_str = str(data.get('quantity', '')).strip()
            if not quantity_str:
                return jsonify({'error': 'Quantity is required'}), 400
            try:
                quantity = int(quantity_str)
                if quantity <= 0:
                    return jsonify({'error': 'Quantity must be greater than 0'}), 400
            except (ValueError, TypeError):
                return jsonify({'error': 'Quantity must be a valid number'}), 400

            # Get and validate location (can be text address or GPS coordinates)
            location = data.get('location', '').strip(
            ) if data.get('location') else ''
            lat = data.get('lat')
            lng = data.get('lng')

            # If location text is empty but GPS coordinates are provided, create location from coordinates
            if not location and lat and lng:
                try:
                    location = f"GPS: {float(lat):.6f}, {float(lng):.6f}"
                except (ValueError, TypeError):
                    pass

            # Final validation - location must be provided (either text or GPS)
            # if not location or location.strip() == '':
            #    return jsonify({'error': 'Location is required. Please enter an address or use GPS to get your location.'}), 400

            if not location:
                location = "Not Provided"

            # Get requester from session automatically
            requester = session.get('username')
            if not requester:
                return jsonify({'error': 'You must be logged in to post a need'}), 401

            # Get victim name (optional, defaults to requester if not provided)
            victim_name = data.get('victim_name', '').strip()

            new_need = Need(
                item=item,
                quantity=quantity,
                requester=requester,  # Automatically set from session
                victim_name=victim_name,
                location=location,
                lat=data.get('lat'),
                lng=data.get('lng'),
                timestamp=datetime.now().strftime("%I:%M %p")
            )
            db.session.add(new_need)
            db.session.commit()
            return jsonify(new_need.to_dict()), 201
        except Exception as e:
            db.session.rollback()  # prevent transaction lock
            print(f"ERROR posting need: {e}")
            return jsonify({'error': str(e)}), 500

    # Get needs (Donor)
    needs = Need.query.all()
    needs.reverse()
    return jsonify([n.to_dict() for n in needs])


@app.route('/api/needs/<int:need_id>', methods=['PATCH'])
def update_need_status(need_id):
    data = request.json
    need = Need.query.get(need_id)
    if not need:
        return jsonify({'error': 'Need not found'}), 404

    if 'status' in data:
        old_status = need.status
        new_status = data['status']
        need.status = new_status

        # If victim confirms receipt (fulfilled), set fleet back to idle
        if new_status == 'fulfilled' and need.assigned_vehicle:
            print(
                f"DEBUG: Releasing fleet {need.assigned_vehicle} for fulfilled need {need.id}")
            fleet = Fleet.query.filter_by(
                vehicle_id=need.assigned_vehicle).first()
            if fleet:
                fleet.status = 'idle'
                print(f"DEBUG: Fleet {fleet.vehicle_id} is now idle.")
            else:
                print(f"DEBUG: Fleet {need.assigned_vehicle} not found!")

    if 'vehicle_id' in data:
        vehicle_id = data['vehicle_id']
        need.assigned_vehicle = vehicle_id

        # Update Fleet Status
        fleet = Fleet.query.filter_by(vehicle_id=vehicle_id).first()
        if fleet:
            fleet.status = 'in_transit'

    db.session.commit()
    return jsonify(need.to_dict())

# API: Simulate Route Optimization


@app.route('/api/route/optimize', methods=['POST'])
def optimize_route():
    data = request.json

    # Try to get from DB IDs first
    start_id = data.get('start_id')
    end_id = data.get('end_id')

    start = None
    end = None

    if start_id:
        start = Location.query.get(start_id)
    if end_id:
        end = Location.query.get(end_id)

    # If not in DB, check for raw coordinates
    class TempLoc:
        def __init__(self, lat, lng, name="Custom Location"):
            self.latitude = float(lat)
            self.longitude = float(lng)
            self.name = name
            self.status = 'unknown'
            self.elevation = 0
            self.type = 'custom'

        def to_dict(self):
            return {
                'name': self.name,
                'latitude': self.latitude,
                'longitude': self.longitude,
                'status': self.status
            }

    if not start and data.get('start_lat') and data.get('start_lng'):
        start = TempLoc(data['start_lat'], data['start_lng'], "Origin")

    if not end and data.get('end_lat') and data.get('end_lng'):
        end = TempLoc(data['end_lat'], data['end_lng'], "Destination")

    if not start or not end:
        return jsonify({'error': 'Invalid locations. Please select valid origin and destination.'}), 400

    # Logic: Risk Assessment based on Terrain Data (Mocked)
    risk_level = 'Low'
    route_status = 'Safe'

    # Mock Risk Logic: Higher latitudes in this demo area are "Hilly/Landslide Prone"
    # e.g. Gitam/Rushikonda (approx > 17.75)
    if end.latitude > 17.75:
        risk_level = 'High'
        route_status = 'Terrain Warning (Landslide Risk)'
    elif end.status == 'high_risk':
        risk_level = 'Critical'
        route_status = 'Avoid Area'

    # Return only risk data (Route geometry handled by Frontend)
    return jsonify({
        'risk_level': risk_level,
        'route_status': route_status
    })

# API: Risk Data & Simulation


@app.route('/api/risk/data', methods=['GET'])
def get_risk_data():
    # Simulate Fetching Official Data
    data = RiskData.query.all()
    return jsonify([d.to_dict() for d in data])


@app.route('/api/risk/simulate', methods=['POST'])
def simulate_risk():
    # Simulate a "Disaster Event" impacting terrain
    # Return impact polygons (mocked)
    data = request.json
    # Assume center is flood zone
    center_lat = 17.4500
    center_lng = 78.4000

    impact_zones = [
        {'lat': center_lat, 'lng': center_lng, 'radius': 2000,
            'risk': 'Extreme', 'color': '#da3633'},  # Core
        {'lat': center_lat, 'lng': center_lng, 'radius': 4000,
            'risk': 'Moderate', 'color': '#d29922'},  # Outer
    ]
    return jsonify({'zones': impact_zones, 'message': 'Terrain Analysis Complete: 2 Impact Zones Identified.'})

# API: Weather Data


@app.route('/api/weather', methods=['GET'])
def get_weather():
    """
    Fetch current weather data. Uses OpenWeatherMap API if API key is available,
    otherwise returns mock data for Hyderabad, India.
    """
    # Default location (Hyderabad, India - matching the app's default location)
    lat = request.args.get('lat', '17.3850')
    lon = request.args.get('lon', '78.4867')

    # Check for OpenWeatherMap API key in environment variable
    api_key = os.environ.get('YOUR_OPEN_WEATHER_API_KEY')

    if api_key:
        try:
            # Use OpenWeatherMap API
            url = f"http://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={api_key}&units=metric"
            with urllib.request.urlopen(url, timeout=5) as response:
                data = json.loads(response.read().decode())
                weather_data = {
                    'temperature': round(data['main']['temp']),
                    'description': data['weather'][0]['description'].title(),
                    'icon': data['weather'][0]['icon'],
                    'city': data.get('name', 'Hyderabad'),
                    'humidity': data['main']['humidity'],
                    'wind_speed': data['wind']['speed']
                }
                return jsonify(weather_data)
        except Exception as e:
            print(f"Weather API Error: {e}")
            # Fall through to mock data

    # Mock weather data (fallback)
    weather_data = {
        'temperature': 34,
        'description': 'Sunny',
        'icon': '01d',
        'city': 'Hyderabad',
        'humidity': 65,
        'wind_speed': 12
    }
    return jsonify(weather_data)

# --- Database Seeder ---


def seed_database():
    if not Location.query.first():
        # Create Locations (Hyderabad)
        # Low elevation = Flood prone
        loc1 = Location(name="Central Warehouse Alpha", type="warehouse", latitude=17.3850,
                        longitude=78.4867, status="accessible", elevation=540, slope=2)
        loc2 = Location(name="Flood Zone Beta (Low-Lying)", type="disaster_zone",
                        latitude=17.4500, longitude=78.4000, status="high_risk", elevation=490, slope=1)
        loc3 = Location(name="Medical Outpost Gamma (Hill)", type="warehouse",
                        latitude=17.5000, longitude=78.5000, status="accessible", elevation=580, slope=15)

        db.session.add_all([loc1, loc2, loc3])
        db.session.commit()

        # Create Resources
        res1 = Resource(name="Rice Bags", category="food",
                        quantity=500, location_id=loc1.id)
        res2 = Resource(name="Emergency Kits", category="medical",
                        quantity=200, location_id=loc3.id)
        res3 = Resource(name="Clean Water", category="water",
                        quantity=1000, location_id=loc1.id)

        db.session.add_all([res1, res2, res3])

        # Create Fleets
        # Capabilities: Offroad, Amphibious, Aerial
        f1 = Fleet(vehicle_id="TRUCK-001", type="truck", status="idle",
                   capacity_kg=5000, capabilities="offroad", is_verified=True)
        f2 = Fleet(vehicle_id="DRONE-X1", type="drone", status="in_transit",
                   capacity_kg=20, capabilities="aerial,thermal_cam", is_verified=True)
        f3 = Fleet(vehicle_id="BOAT-B5", type="boat", status="maintenance",
                   capacity_kg=1000, capabilities="amphibious", is_verified=True)
        f4 = Fleet(vehicle_id="PVT-VAN-09", type="truck", status="idle",
                   capacity_kg=800, capabilities="standard", is_verified=False)

        db.session.add_all([f1, f2, f3, f4])

        # Create Alerts
        a1 = Alert(message="Heavy rainfall detected near Flood Zone Beta.",
                   severity="critical", timestamp="10:00 AM")
        a2 = Alert(message="Warehouse Alpha restocking complete.",
                   severity="info", timestamp="09:30 AM")

        db.session.add_all([a1, a2])

        # Create Risk Data
        rd1 = RiskData(parameter="Rainfall", value="120.5", unit="mm",
                       threshold="100.0", status="breached", timestamp="10:00 AM")
        rd2 = RiskData(parameter="River Level", value="14.2", unit="ft",
                       threshold="15.0", status="normal", timestamp="10:00 AM")
        rd3 = RiskData(parameter="Seismic Risk", value="3.2", unit="Magnitude",
                       threshold="5.0", status="normal", timestamp="10:05 AM")
        rd4 = RiskData(parameter="Live Weather", value="34°C", unit="(Sunny)",
                       threshold="45°C", status="normal", timestamp="10:05 AM")
        db.session.add_all([rd1, rd2, rd3, rd4])

        # Create Users
        u1 = User(username="victim1", role="victim")
        u1.set_password("password")
        u2 = User(username="donor1", role="donor")
        u2.set_password("password")

        db.session.add_all([u1, u2])

        # Create Initial Needs
        n1 = Need(item="Blankets", quantity=50,
                  requester="victim1", timestamp="10:05 AM")
        n2 = Need(item="Baby Formula", quantity=20,
                  requester="victim1", timestamp="10:10 AM")
        db.session.add_all([n1, n2])

        db.session.commit()
        print("Database seeded with new features!")

    # Check for extra fleets (Air, Heli) and add if missing
    if not Fleet.query.filter_by(vehicle_id="AIR-01").first():
        f_air = Fleet(vehicle_id="AIR-01", type="airplane", status="idle",
                      capacity_kg=2000, capabilities="aerial,long_range", is_verified=True)
        db.session.add(f_air)

    if not Fleet.query.filter_by(vehicle_id="HELI-01").first():
        f_heli = Fleet(vehicle_id="HELI-01", type="helicopter", status="idle",
                       capacity_kg=500, capabilities="aerial,rescue,vtol", is_verified=True)
        db.session.add(f_heli)

    db.session.commit()


if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        seed_database()
    app.run(debug=True, port=5001)
