from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func

load_dotenv()
app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL", "sqlite:///expense_tracker.db")
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
CORS(app)


db = SQLAlchemy(app)

class PersonalExpense(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    category = db.Column(db.String(60), nullable=False)
    description = db.Column(db.String(255), default="")
    spent_on = db.Column(db.Date, nullable=False, default=date.today)
    payment_method = db.Column(db.String(40), default="Other")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Vehicle(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    make = db.Column(db.String(80), default="")
    model = db.Column(db.String(80), default="")
    year = db.Column(db.Integer, nullable=True)
    fuel_type = db.Column(db.String(30), default="Gasoline")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class OdometerReading(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey("vehicle.id"), nullable=False)
    reading = db.Column(db.Integer, nullable=False)
    recorded_on = db.Column(db.Date, nullable=False, default=date.today)
    note = db.Column(db.String(255), default="")
    vehicle = db.relationship("Vehicle", backref="odometer_readings")


class FuelRecord(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey("vehicle.id"), nullable=False)
    purchased_on = db.Column(db.Date, nullable=False, default=date.today)
    odometer = db.Column(db.Integer, nullable=False)
    gallons = db.Column(db.Numeric(8, 3), nullable=False)
    price_per_gallon = db.Column(db.Numeric(8, 3), nullable=False)
    total_cost = db.Column(db.Numeric(10, 2), nullable=False)
    is_full_tank = db.Column(db.Boolean, default=False, nullable=False)
    station = db.Column(db.String(100), default="")
    vehicle = db.relationship("Vehicle", backref="fuel_records")


class ServiceRecord(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey("vehicle.id"), nullable=False)
    serviced_on = db.Column(db.Date, nullable=False, default=date.today)
    service_type = db.Column(db.String(80), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    odometer = db.Column(db.Integer, nullable=True)
    notes = db.Column(db.String(255), default="")
    vehicle = db.relationship("Vehicle", backref="service_records")


def money(value):
    return float(value or 0)


def parse_date(value, default=None):
    if not value:
        return default or date.today()
    return date.fromisoformat(value)


def required_decimal(data, key):
    try:
        value = Decimal(str(data.get(key, "")))
        if value <= 0:
            raise ValueError(f"{key} must be greater than zero")
        return value
    except (InvalidOperation, ValueError):
        raise ValueError(f"Enter a valid positive {key}")


def month_bounds(month_value):
    if month_value:
        y, m = [int(x) for x in month_value.split("-")]
        start = date(y, m, 1)
    else:
        today = date.today()
        start = date(today.year, today.month, 1)
    end = date(start.year + (start.month == 12), (start.month % 12) + 1, 1)
    return start, end


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/vehicles")
def get_vehicles():
    vehicles = Vehicle.query.order_by(Vehicle.name).all()
    return jsonify([{"id": v.id, "name": v.name, "make": v.make, "model": v.model,
                     "year": v.year, "fuel_type": v.fuel_type} for v in vehicles])


@app.post("/api/vehicles")
def add_vehicle():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Vehicle name is required"}), 400
    vehicle = Vehicle(name=name, make=data.get("make", "").strip(),
                      model=data.get("model", "").strip(),
                      year=data.get("year") or None, fuel_type=data.get("fuel_type", "Gasoline"))
    db.session.add(vehicle)
    db.session.commit()
    return jsonify({"id": vehicle.id, "name": vehicle.name}), 201


@app.post("/api/expenses")
def add_expense():
    data = request.get_json() or {}
    try:
        amount = required_decimal(data, "amount")
        category = (data.get("category") or "").strip()
        if not category:
            raise ValueError("Choose a category")
        item = PersonalExpense(amount=amount, category=category,
            description=(data.get("description") or "").strip(),
            spent_on=parse_date(data.get("spent_on")),
            payment_method=data.get("payment_method", "Other"))
        db.session.add(item)
        db.session.commit()
        return jsonify({"id": item.id}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.get("/api/expenses")
def get_expenses():
    start, end = month_bounds(request.args.get("month"))
    rows = PersonalExpense.query.filter(PersonalExpense.spent_on >= start,
        PersonalExpense.spent_on < end).order_by(PersonalExpense.spent_on.desc()).all()
    return jsonify([{"id": x.id, "amount": money(x.amount), "category": x.category,
        "description": x.description, "spent_on": x.spent_on.isoformat(),
        "payment_method": x.payment_method} for x in rows])


@app.post("/api/fuel")
def add_fuel():
    data = request.get_json() or {}
    try:
        vehicle_id = int(data.get("vehicle_id"))
        vehicle = db.session.get(Vehicle, vehicle_id)
        if not vehicle:
            raise ValueError("Select a valid vehicle")
        gallons = required_decimal(data, "gallons")
        price = required_decimal(data, "price_per_gallon")
        odometer = int(data.get("odometer"))
        if odometer < 0:
            raise ValueError("Odometer cannot be negative")
        # Guard against accidentally entering a reading lower than the latest known one.
        latest = OdometerReading.query.filter_by(vehicle_id=vehicle_id).order_by(
            OdometerReading.recorded_on.desc(), OdometerReading.id.desc()).first()
        if latest and odometer < latest.reading:
            raise ValueError("Odometer reading cannot be lower than the latest saved reading")
        total = (gallons * price).quantize(Decimal("0.01"))
        record = FuelRecord(vehicle_id=vehicle_id, purchased_on=parse_date(data.get("purchased_on")),
            odometer=odometer, gallons=gallons, price_per_gallon=price, total_cost=total,
            is_full_tank=bool(data.get("is_full_tank")), station=(data.get("station") or "").strip())
        db.session.add(record)
        db.session.add(OdometerReading(vehicle_id=vehicle_id, reading=odometer,
            recorded_on=record.purchased_on, note="Fuel stop"))
        db.session.commit()
        return jsonify({"id": record.id, "total_cost": money(total)}), 201
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc) or "Enter valid fuel details"}), 400


@app.post("/api/odometer")
def add_odometer():
    data = request.get_json() or {}
    try:
        vehicle_id = int(data.get("vehicle_id"))
        reading = int(data.get("reading"))
        if not db.session.get(Vehicle, vehicle_id):
            raise ValueError("Select a valid vehicle")
        if reading < 0:
            raise ValueError("Odometer cannot be negative")
        latest = OdometerReading.query.filter_by(vehicle_id=vehicle_id).order_by(
            OdometerReading.recorded_on.desc(), OdometerReading.id.desc()).first()
        if latest and reading < latest.reading:
            raise ValueError("New odometer reading must be at least the previous reading")
        item = OdometerReading(vehicle_id=vehicle_id, reading=reading,
            recorded_on=parse_date(data.get("recorded_on")), note=(data.get("note") or "").strip())
        db.session.add(item)
        db.session.commit()
        return jsonify({"id": item.id}), 201
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc) or "Enter a valid odometer reading"}), 400


@app.post("/api/service")
def add_service():
    data = request.get_json() or {}
    try:
        vehicle_id = int(data.get("vehicle_id"))
        if not db.session.get(Vehicle, vehicle_id):
            raise ValueError("Select a valid vehicle")
        service_type = (data.get("service_type") or "").strip()
        if not service_type:
            raise ValueError("Enter a service type")
        amount = required_decimal(data, "amount")
        odometer = int(data["odometer"]) if data.get("odometer") else None
        item = ServiceRecord(vehicle_id=vehicle_id, serviced_on=parse_date(data.get("serviced_on")),
            service_type=service_type, amount=amount, odometer=odometer,
            notes=(data.get("notes") or "").strip())
        db.session.add(item)
        db.session.commit()
        return jsonify({"id": item.id}), 201
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc) or "Enter valid service details"}), 400


@app.get("/api/dashboard")
def dashboard():
    start, end = month_bounds(request.args.get("month"))
    personal = db.session.query(func.coalesce(func.sum(PersonalExpense.amount), 0)).filter(
        PersonalExpense.spent_on >= start, PersonalExpense.spent_on < end).scalar()
    fuel = db.session.query(func.coalesce(func.sum(FuelRecord.total_cost), 0)).filter(
        FuelRecord.purchased_on >= start, FuelRecord.purchased_on < end).scalar()
    service = db.session.query(func.coalesce(func.sum(ServiceRecord.amount), 0)).filter(
        ServiceRecord.serviced_on >= start, ServiceRecord.serviced_on < end).scalar()
    categories = db.session.query(PersonalExpense.category,
        func.sum(PersonalExpense.amount)).filter(PersonalExpense.spent_on >= start,
        PersonalExpense.spent_on < end).group_by(PersonalExpense.category).all()
    total_vehicle = money(fuel) + money(service)
    return jsonify({
        "month": start.strftime("%Y-%m"),
        "personal_total": money(personal),
        "fuel_total": money(fuel),
        "service_total": money(service),
        "vehicle_total": total_vehicle,
        "combined_total": money(personal) + total_vehicle,
        "category_breakdown": [{"category": c, "amount": money(a)} for c, a in categories]
    })


@app.get("/api/reports")
def reports():
    start, end = month_bounds(request.args.get("month"))
    fuel_rows = FuelRecord.query.filter(FuelRecord.purchased_on >= start,
        FuelRecord.purchased_on < end).order_by(FuelRecord.purchased_on.asc()).all()
    service_rows = ServiceRecord.query.filter(ServiceRecord.serviced_on >= start,
        ServiceRecord.serviced_on < end).order_by(ServiceRecord.serviced_on.asc()).all()
    odometer_rows = OdometerReading.query.filter(OdometerReading.recorded_on >= start,
        OdometerReading.recorded_on < end).order_by(OdometerReading.recorded_on.asc()).all()

    # Per-vehicle full-to-full MPG: distance between consecutive full fill-ups / gallons at later fill-up.
    mpg = []
    for vehicle in Vehicle.query.all():
        fulls = FuelRecord.query.filter_by(vehicle_id=vehicle.id, is_full_tank=True).order_by(
            FuelRecord.purchased_on.asc(), FuelRecord.id.asc()).all()
        for previous, current in zip(fulls, fulls[1:]):
            distance = current.odometer - previous.odometer
            if distance >= 0 and current.gallons:
                mpg.append({"vehicle": vehicle.name, "date": current.purchased_on.isoformat(),
                            "miles": distance, "gallons": float(current.gallons),
                            "mpg": round(distance / float(current.gallons), 2)})
    return jsonify({
        "fuel_records": [{"date": x.purchased_on.isoformat(), "vehicle": x.vehicle.name,
            "gallons": float(x.gallons), "cost": money(x.total_cost), "odometer": x.odometer,
            "full_tank": x.is_full_tank} for x in fuel_rows],
        "service_records": [{"date": x.serviced_on.isoformat(), "vehicle": x.vehicle.name,
            "type": x.service_type, "amount": money(x.amount)} for x in service_rows],
        "odometer_readings": [{"date": x.recorded_on.isoformat(), "vehicle": x.vehicle.name,
            "reading": x.reading} for x in odometer_rows],
        "mpg_estimates": mpg
    })


with app.app_context():
    db.create_all()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)
