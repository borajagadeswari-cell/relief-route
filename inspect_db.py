
from app import app, db, Fleet, Need

with app.app_context():
    print("Fleets Status:")
    fleets = Fleet.query.all()
    for f in fleets:
        print(f"Vehicle: {f.vehicle_id}, Status: {f.status}")

    print("\nNeeds:")
    needs = Need.query.all()
    for n in needs:
        print(f"Need: {n.item}, Status: {n.status}, Assigned: {n.assigned_vehicle}")
