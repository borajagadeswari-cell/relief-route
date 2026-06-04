# 🚑 Relief Route – Smart Disaster Relief & Logistics Management System

## 📌 Overview

Relief Route is a web-based disaster relief coordination platform designed to improve emergency response and humanitarian aid management. The system helps relief organizations, volunteers, donors, and coordinators efficiently manage resources, track aid requests, monitor logistics fleets, and coordinate disaster response operations in real time.

The platform provides a centralized dashboard for managing relief activities, ensuring that resources reach affected areas quickly and effectively during emergencies such as floods, earthquakes, cyclones, and other natural disasters.

---

## ✨ Features

### 🔐 User Authentication

* Secure login and registration system
* Role-based access management
* Session handling and authentication

### 📦 Resource Management

* Track available relief materials
* Monitor inventory levels
* Manage resource allocation

### 🆘 Relief Request Management

* Submit emergency aid requests
* Track request status
* Prioritize critical cases

### 🚚 Fleet & Logistics Tracking

* Manage relief vehicles
* Monitor transportation activities
* Track delivery progress

### 📍 Disaster Zone Management

* Register affected locations
* Monitor disaster-prone areas
* Coordinate relief efforts geographically

### ⚠️ Emergency Alerts

* Send notifications to users
* Display disaster warnings
* Improve emergency communication

### 🌦 Weather Monitoring

* Real-time weather information
* Weather API integration
* Disaster preparedness support

### 📊 Dashboard & Analytics

* View operational statistics
* Monitor relief activities
* Analyze response performance

---

## 🛠 Technologies Used

### Backend

* Python
* Flask
* SQLAlchemy
* Flask-CORS

### Database

* SQLite

### Frontend

* HTML5
* CSS3
* JavaScript
* Bootstrap

### APIs

* OpenWeather API

---

## 📂 Project Structure

```text
ReliefRoute/
│
├── app.py
├── models.py
├── routes/
├── templates/
├── static/
├── database/
├── requirements.txt
├── .env
└── README.md
```

---

## 🚀 Installation

### Clone Repository

```bash
git clone https://github.com/yourusername/ReliefRoute.git
cd ReliefRoute
```

### Create Virtual Environment

```bash
python -m venv venv
```

### Activate Environment

Windows:

```bash
venv\Scripts\activate
```

Linux/macOS:

```bash
source venv/bin/activate
```

### Install Dependencies

```bash
pip install -r requirements.txt
```

### Configure Environment Variables

Create a `.env` file:

```env
SECRET_KEY=your_secret_key
YOUR_OPEN_WEATHER_API_KEY=your_api_key
```

### Run Application

```bash
python app.py
```

Open:

```text
http://127.0.0.1:5000
```

---

## 🎯 Objectives

* Improve disaster response efficiency
* Enable faster aid distribution
* Centralize emergency management operations
* Enhance coordination among stakeholders
* Support data-driven decision making

---

## 🔮 Future Enhancements

* Real-time GPS vehicle tracking
* SMS and Email alert system
* AI-based disaster prediction
* Mobile application support
* Multi-language support
* Cloud deployment integration

---

## 👨‍💻 Author

Developed as a Disaster Relief and Logistics Management Project using Flask and Python.

---

## 📄 License

This project is licensed under the MIT License. Feel free to use, modify, and distribute it for educational and development purposes.
