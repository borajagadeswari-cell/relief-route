
from app import app, db, Fleet

with app.app_context():
    fleets = Fleet.query.all()
    for f in fleets:
        f.status = 'idle'
        print(f"Resetting {f.vehicle_id} to idle")
    db.session.commit()
    print("All fleets have been reset to idle.")
