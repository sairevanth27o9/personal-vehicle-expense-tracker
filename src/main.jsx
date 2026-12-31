import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { LayoutDashboard, Wallet, CarFront, Fuel, Wrench, Gauge, Plus, RefreshCw } from "lucide-react";
import "./style.css";

const API = "/api";
const money = n => new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"}).format(Number(n || 0));
const today = new Date().toISOString().slice(0,10);
const thisMonth = today.slice(0,7);

function App() {
  const [tab, setTab] = useState("dashboard");
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [reports, setReports] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function api(path, options={}) {
    const res = await fetch(API + path, {headers:{"Content-Type":"application/json"}, ...options});
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Something went wrong");
    return body;
  }
  async function refresh() {
    setBusy(true);
    try {
      const [d,v,e,r] = await Promise.all([
        api(`/dashboard?month=${month}`), api("/vehicles"),
        api(`/expenses?month=${month}`), api(`/reports?month=${month}`)
      ]);
      setData(d); setVehicles(v); setExpenses(e); setReports(r);
    } catch (e) { setNotice(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { refresh(); }, [month]);

  async function submit(path, payload, success) {
    try { await api(path, {method:"POST", body:JSON.stringify(payload)}); setNotice(success); await refresh(); }
    catch(e) { setNotice(e.message); }
  }

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Wallet size={21}/></div><div><b>My Expense Tracker</b><small>Personal + Vehicle</small></div></div>
      <nav>
        {[["dashboard","Overview",LayoutDashboard],["personal","Personal expenses",Wallet],["vehicle","Vehicles",CarFront],["fuel","Fuel & mileage",Fuel],["service","Servicing",Wrench],["reports","Reports",Gauge]].map(([id,label,Icon]) =>
          <button key={id} className={tab===id?"nav active":"nav"} onClick={()=>setTab(id)}><Icon size={18}/>{label}</button>)}
      </nav>
      <div className="sidebar-foot">USD ($) · Manual tracking</div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">YOUR MONEY, IN ONE PLACE</div><h1>{({dashboard:"Overview",personal:"Personal expenses",vehicle:"Vehicles",fuel:"Fuel & mileage",service:"Vehicle servicing",reports:"Reports"})[tab]}</h1></div>
        <div className="top-actions"><input aria-label="Report month" type="month" value={month} onChange={e=>setMonth(e.target.value)}/><button className="icon-btn" onClick={refresh} title="Refresh"><RefreshCw size={17}/></button></div>
      </header>
      {notice && <div className="notice" onClick={()=>setNotice("")}>{notice} <span>×</span></div>}
      {busy && <div className="loading">Updating your records…</div>}
      {tab==="dashboard" && <Dashboard data={data} expenses={expenses} reports={reports}/>}
      {tab==="personal" && <Personal expenses={expenses} submit={submit}/>}
      {tab==="vehicle" && <Vehicles vehicles={vehicles} submit={submit}/>}
      {tab==="fuel" && <FuelPage vehicles={vehicles} reports={reports} submit={submit}/>}
      {tab==="service" && <Service vehicles={vehicles} submit={submit}/>}
      {tab==="reports" && <Reports data={data} reports={reports}/>}
    </main>
  </div>;
}

function Stat({label,value,sub,accent}) { return <div className="stat"><div className="stat-label">{label}</div><div className="stat-value">{money(value)}</div><div className="stat-sub">{sub}</div><div className={"stat-accent "+(accent||"")}></div></div>; }

function Dashboard({data,expenses,reports}) {
  if (!data) return <div className="empty">Your dashboard will appear after the API connects.</div>;
  const pie = (data.category_breakdown||[]).map(x=>({name:x.category,value:x.amount}));
  return <>
    <section className="welcome"><div><div className="eyebrow light">MONTHLY SNAPSHOT</div><h2>Know where every dollar goes.</h2><p>Personal spending and vehicle costs, together in one view.</p></div><div className="welcome-mark"><Wallet size={42}/></div></section>
    <section className="stats">
      <Stat label="Combined spending" value={data.combined_total} sub="All tracked expenses" accent="green"/>
      <Stat label="Personal expenses" value={data.personal_total} sub="Everyday spending"/>
      <Stat label="Vehicle expenses" value={data.vehicle_total} sub="Fuel + servicing"/>
      <Stat label="Fuel spending" value={data.fuel_total} sub="Recorded fuel purchases"/>
    </section>
    <section className="grid-two">
      <div className="panel"><div className="panel-head"><div><h3>Personal spending by category</h3><p>Category totals for the selected month</p></div></div>
        {pie.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={62} outerRadius={94} paddingAngle={3}>{pie.map((x,i)=><Cell key={x.name} fill={["#2f7d68","#e5a44c","#5479a6","#9b83bd","#d17a73","#83a6a0"][i%6]}/>)}</Pie><Tooltip formatter={v=>money(v)}/></PieChart></ResponsiveContainer><div className="legend">{pie.map((x,i)=><span key={x.name}><i style={{background:["#2f7d68","#e5a44c","#5479a6","#9b83bd","#d17a73","#83a6a0"][i%6]}}/>{x.name} <b>{money(x.value)}</b></span>)}</div></div> : <div className="empty">Add personal expenses to see your category breakdown.</div>}
      </div>
      <div className="panel"><div className="panel-head"><div><h3>Vehicle activity</h3><p>Fuel and maintenance records</p></div></div>
        <div className="mini-row"><div className="mini-icon fuel"><Fuel/></div><div><b>Fuel purchases</b><small>{reports?.fuel_records?.length||0} recorded this month</small></div><strong>{money(data.fuel_total)}</strong></div>
        <div className="mini-row"><div className="mini-icon service"><Wrench/></div><div><b>Service & repairs</b><small>{reports?.service_records?.length||0} recorded this month</small></div><strong>{money(data.service_total)}</strong></div>
        <div className="tip"><Gauge size={18}/><span>Record full-tank fill-ups with odometer readings to estimate MPG accurately.</span></div>
      </div>
    </section>
    <div className="panel"><div className="panel-head"><div><h3>Recent personal expenses</h3><p>Latest entries for the selected month</p></div></div>
      {expenses.length ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Payment</th><th className="right">Amount</th></tr></thead><tbody>{expenses.slice(0,6).map(x=><tr key={x.id}><td>{x.spent_on}</td><td><span className="tag">{x.category}</span></td><td>{x.description||"—"}</td><td>{x.payment_method}</td><td className="right amount">{money(x.amount)}</td></tr>)}</tbody></table></div>:<div className="empty">No personal expenses yet. Add your first expense to get started.</div>}
    </div>
  </>;
}

function FormPanel({title,desc,children}) { return <div className="panel form-panel"><div className="panel-head"><div><h3>{title}</h3><p>{desc}</p></div></div>{children}</div>; }
function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }

function Personal({expenses,submit}) {
  const [f,setF]=useState({amount:"",category:"Groceries",description:"",spent_on:today,payment_method:"Debit card"});
  const change=(k,v)=>setF({...f,[k]:v});
  return <div className="content-grid"><FormPanel title="Add a personal expense" desc="Record purchases, bills, and everyday spending."><form onSubmit={e=>{e.preventDefault();submit("/expenses",f,"Personal expense saved.");setF({...f,amount:"",description:""});}}>
    <div className="form-grid"><Field label="Amount (USD)"><input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e=>change("amount",e.target.value)} placeholder="0.00"/></Field><Field label="Category"><select value={f.category} onChange={e=>change("category",e.target.value)}>{["Rent","Groceries","Dining","Utilities","Shopping","Transportation","Healthcare","Entertainment","Subscriptions","Travel","Other"].map(x=><option>{x}</option>)}</select></Field><Field label="Date"><input type="date" value={f.spent_on} onChange={e=>change("spent_on",e.target.value)}/></Field><Field label="Payment method"><select value={f.payment_method} onChange={e=>change("payment_method",e.target.value)}>{["Debit card","Credit card","Cash","Bank transfer","Other"].map(x=><option>{x}</option>)}</select></Field><Field label="Description"><input value={f.description} onChange={e=>change("description",e.target.value)} placeholder="What was this expense for?"/></Field></div><button className="primary"><Plus size={17}/> Save expense</button>
  </form></FormPanel><div className="panel"><h3>Expense history</h3><p className="muted">Selected month</p>{expenses.length?expenses.map(x=><div className="history-row" key={x.id}><div><b>{x.category}</b><small>{x.spent_on} · {x.description||x.payment_method}</small></div><strong>{money(x.amount)}</strong></div>):<div className="empty">No expenses recorded for this month.</div>}</div></div>;
}

function Vehicles({vehicles,submit}) {
  const [f,setF]=useState({name:"",make:"",model:"",year:"",fuel_type:"Gasoline"});
  return <div className="content-grid"><FormPanel title="Register a vehicle" desc="Add each vehicle once, then attach fuel and service records to it."><form onSubmit={e=>{e.preventDefault();submit("/vehicles",f,"Vehicle added.");setF({name:"",make:"",model:"",year:"",fuel_type:"Gasoline"});}}><div className="form-grid"><Field label="Vehicle name"><input required value={f.name} onChange={e=>setF({...f,name:e.target.value})} placeholder="My car"/></Field><Field label="Make"><input value={f.make} onChange={e=>setF({...f,make:e.target.value})} placeholder="Toyota"/></Field><Field label="Model"><input value={f.model} onChange={e=>setF({...f,model:e.target.value})} placeholder="Camry"/></Field><Field label="Year"><input type="number" value={f.year} onChange={e=>setF({...f,year:e.target.value})} placeholder="2022"/></Field><Field label="Fuel type"><select value={f.fuel_type} onChange={e=>setF({...f,fuel_type:e.target.value})}><option>Gasoline</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></select></Field></div><button className="primary"><Plus size={17}/> Add vehicle</button></form></FormPanel><div className="panel"><h3>Your vehicles</h3><p className="muted">Vehicles registered in this tracker</p>{vehicles.length?vehicles.map(v=><div className="vehicle-card" key={v.id}><div className="vehicle-symbol"><CarFront/></div><div><b>{v.name}</b><small>{[v.year,v.make,v.model,v.fuel_type].filter(Boolean).join(" · ")}</small></div></div>):<div className="empty">No vehicles yet. Register your vehicle to start tracking mileage and fuel.</div>}</div></div>;
}

function VehicleSelect({vehicles,value,onChange}) { return <Field label="Vehicle"><select required value={value} onChange={onChange}><option value="">Choose a vehicle</option>{vehicles.map(v=><option value={v.id} key={v.id}>{v.name}</option>)}</select></Field>; }

function FuelPage({vehicles,reports,submit}) {
  const [f,setF]=useState({vehicle_id:"",purchased_on:today,odometer:"",gallons:"",price_per_gallon:"",is_full_tank:true,station:""});
  const total=(Number(f.gallons||0)*Number(f.price_per_gallon||0));
  return <div className="content-grid"><FormPanel title="Record a fuel purchase" desc="Enter gallons, price, and the odometer reading shown at the pump."><form onSubmit={e=>{e.preventDefault();submit("/fuel",f,"Fuel purchase and odometer reading saved.");setF({...f,odometer:"",gallons:"",price_per_gallon:"",station:""});}}><div className="form-grid"><VehicleSelect vehicles={vehicles} value={f.vehicle_id} onChange={e=>setF({...f,vehicle_id:e.target.value})}/><Field label="Purchase date"><input type="date" value={f.purchased_on} onChange={e=>setF({...f,purchased_on:e.target.value})}/></Field><Field label="Odometer (miles)"><input required type="number" min="0" value={f.odometer} onChange={e=>setF({...f,odometer:e.target.value})} placeholder="e.g. 45200"/></Field><Field label="Gallons"><input required type="number" min="0.001" step="0.001" value={f.gallons} onChange={e=>setF({...f,gallons:e.target.value})} placeholder="0.000"/></Field><Field label="Price per gallon ($)"><input required type="number" min="0.001" step="0.001" value={f.price_per_gallon} onChange={e=>setF({...f,price_per_gallon:e.target.value})} placeholder="0.000"/></Field><Field label="Gas station"><input value={f.station} onChange={e=>setF({...f,station:e.target.value})} placeholder="Optional"/></Field></div><label className="check"><input type="checkbox" checked={f.is_full_tank} onChange={e=>setF({...f,is_full_tank:e.target.checked})}/> This was a full-tank fill-up</label><div className="calculated">Estimated fuel total <b>{money(total)}</b></div><button className="primary" disabled={!vehicles.length}><Plus size={17}/> Save fuel record</button>{!vehicles.length&&<p className="form-hint">Register a vehicle before adding fuel.</p>}</form></FormPanel><div className="panel"><h3>Fuel & mileage notes</h3><div className="tip"><Gauge size={18}/><span>Every fuel entry also saves an odometer reading.</span></div><div className="tip"><Fuel size={18}/><span>Mark full tanks consistently. The app estimates MPG between consecutive full-tank records.</span></div><h3 className="subhead">Fuel records this month</h3>{reports?.fuel_records?.length?reports.fuel_records.map((x,i)=><div className="history-row" key={i}><div><b>{x.vehicle}</b><small>{x.date} · {x.gallons} gal · {x.odometer.toLocaleString()} mi</small></div><strong>{money(x.cost)}</strong></div>):<div className="empty">No fuel records for this month.</div>}</div></div>;
}

function Service({vehicles,submit}) {
  const [f,setF]=useState({vehicle_id:"",serviced_on:today,service_type:"Oil change",amount:"",odometer:"",notes:""});
  return <div className="content-grid"><FormPanel title="Add servicing or repair" desc="Track maintenance costs and the odometer at service time."><form onSubmit={e=>{e.preventDefault();submit("/service",f,"Service record saved.");setF({...f,amount:"",odometer:"",notes:""});}}><div className="form-grid"><VehicleSelect vehicles={vehicles} value={f.vehicle_id} onChange={e=>setF({...f,vehicle_id:e.target.value})}/><Field label="Service date"><input type="date" value={f.serviced_on} onChange={e=>setF({...f,serviced_on:e.target.value})}/></Field><Field label="Service type"><select value={f.service_type} onChange={e=>setF({...f,service_type:e.target.value})}>{["Oil change","Tire rotation","Tire replacement","Brake service","Battery","Repair","Inspection","Other"].map(x=><option>{x}</option>)}</select></Field><Field label="Cost (USD)"><input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e=>setF({...f,amount:e.target.value})} placeholder="0.00"/></Field><Field label="Odometer (miles, optional)"><input type="number" min="0" value={f.odometer} onChange={e=>setF({...f,odometer:e.target.value})} placeholder="e.g. 45500"/></Field><Field label="Notes"><input value={f.notes} onChange={e=>setF({...f,notes:e.target.value})} placeholder="Details or next service due"/></Field></div><button className="primary" disabled={!vehicles.length}><Plus size={17}/> Save service record</button>{!vehicles.length&&<p className="form-hint">Register a vehicle before adding service records.</p>}</form></FormPanel><div className="panel"><h3>Maintenance reminders</h3><p className="muted">For version 1, add the service date, odometer, cost, and notes. Automated reminders can be added next.</p><div className="tip"><Wrench size={18}/><span>Keep oil changes, repairs, tires, and inspections in one vehicle history.</span></div></div></div>;
}

function Reports({data,reports}) {
  const mpg=reports?.mpg_estimates||[];
  const chart=[{name:"Personal",amount:data?.personal_total||0},{name:"Fuel",amount:data?.fuel_total||0},{name:"Service",amount:data?.service_total||0}];
  return <><div className="stats"><Stat label="Combined spending" value={data?.combined_total} sub="Selected month"/><Stat label="Personal" value={data?.personal_total} sub="Everyday costs"/><Stat label="Fuel" value={data?.fuel_total} sub="Fuel purchases"/><Stat label="Service" value={data?.service_total} sub="Maintenance and repairs"/></div><div className="grid-two"><div className="panel"><h3>Spending comparison</h3><p className="muted">Personal versus vehicle costs</p><div className="chart-wrap"><ResponsiveContainer width="100%" height={260}><BarChart data={chart}><XAxis dataKey="name"/><YAxis/><Tooltip formatter={v=>money(v)}/><Bar dataKey="amount" fill="#2f7d68" radius={[7,7,0,0]}/></BarChart></ResponsiveContainer></div></div><div className="panel"><h3>Fuel efficiency estimates</h3><p className="muted">Calculated between consecutive full-tank records</p>{mpg.length?mpg.map((x,i)=><div className="history-row" key={i}><div><b>{x.vehicle} · {x.date}</b><small>{x.miles} miles / {x.gallons} gallons</small></div><strong>{x.mpg} MPG</strong></div>):<div className="empty">No full-to-full MPG estimate yet. Record two full-tank fill-ups for the same vehicle.</div>}</div></div><div className="panel"><h3>Odometer readings this month</h3>{reports?.odometer_readings?.length?reports.odometer_readings.map((x,i)=><div className="history-row" key={i}><div><b>{x.vehicle}</b><small>{x.date}</small></div><strong>{x.reading.toLocaleString()} mi</strong></div>):<div className="empty">No odometer readings this month.</div>}</div></>;
}

createRoot(document.getElementById("root")).render(<App/>);
