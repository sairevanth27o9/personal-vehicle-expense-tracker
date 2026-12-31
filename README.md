# Personal & Vehicle Expense Tracker — MVP

A single-user-friendly starter application for tracking personal expenses and vehicle costs in USD.

## Stack
- React + Vite frontend
- Python Flask REST API
- SQLAlchemy ORM
- MySQL supported; SQLite is the default for a quick local demo
- Recharts for dashboard charts

## Features in this starter
- Dashboard with personal, vehicle, and combined spending totals
- Add personal expenses
- Register vehicles
- Record fuel purchases with odometer, gallons, price per gallon, and full-tank flag
- Record odometer readings
- Record servicing / repair costs
- Monthly totals and category breakdown
- Basic MPG calculation from consecutive full-tank fill-ups

## 1. Run the backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

The API runs at http://localhost:5000.

By default, it uses SQLite (`sqlite:///expense_tracker.db`) so you can run it immediately.
To use MySQL, edit `DATABASE_URL` in `backend/.env`:

```env
DATABASE_URL=mysql+pymysql://YOUR_USER:YOUR_PASSWORD@localhost:3306/expense_tracker
```

Create the database first:

```sql
CREATE DATABASE expense_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Tables are created automatically on first run. `schema.sql` documents the relational design.

## 2. Run the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## 3. First use
1. Add a vehicle in the Vehicles section.
2. Enter an initial odometer reading.
3. Add fuel records. Mark a fill-up as "Full tank" when the tank is filled completely.
4. Add servicing or repair costs.
5. Add everyday personal expenses.
6. Review the dashboard and monthly report.

## Mileage / MPG notes
- Distance between readings = newer odometer - older odometer.
- MPG is estimated using the distance between consecutive full-tank fuel records divided by gallons purchased at the later full-tank fill-up.
- The first full-tank record establishes a baseline and does not produce MPG.
- Partial refills are stored but excluded from the full-to-full MPG estimate.
- Keep odometer units consistent for each vehicle. This MVP assumes miles and gallons.

## Important next steps before real-world deployment
This starter is a local MVP, not a production financial product. Before public deployment, add authentication, per-user authorization, CSRF protection where applicable, rate limiting, backups, migrations, secure secrets management, and automated tests. Never commit real credentials to source control.
