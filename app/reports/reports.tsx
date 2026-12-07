"use client";

import { useState } from "react";
import type { ReportEvent } from "../../lib/reporting";

const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function Reports({ events }: { events: ReportEvent[] }) {
  const [period, setPeriod] = useState("");
  const months = Array.from(new Set(events.map(event => event.month))).sort().reverse();
  const visible = events.filter(event => !period || event.month === period);
  const bookings = visible.filter(event => event.kind === "booking");
  const total = bookings.reduce((sum, booking) => sum + booking.amount, 0);
  const monthly = months.filter(month => !period || month === period).map(month => ({
    month, booked: bookings.filter(event => event.month === month).reduce((sum, event) => sum + event.amount, 0),
  }));
  const peak = Math.max(1, ...monthly.map(row => row.booked));
  return <section className="panel reports"><div className="panel-title"><h2>Activity by month</h2>
    <label>Reporting period <select value={period} onChange={event => setPeriod(event.target.value)}>
      <option value="">All time</option>{months.map(month => <option key={month}>{month}</option>)}</select></label></div>
    <dl className="report-kpis">
      <div><dt>RFQs submitted</dt><dd>{visible.filter(event => event.kind === "request").length}</dd></div>
      <div><dt>Quotes released</dt><dd>{visible.filter(event => event.kind === "release").length}</dd></div>
      <div><dt>Orders accepted</dt><dd>{bookings.length}</dd></div>
      <div><dt>Booked sales</dt><dd>{usd(total)}</dd></div>
    </dl>
    <h3>Monthly booked sales</h3>
    <p className="muted">Sales use the acceptance date and include quoted tooling. Each RFQ and quote uses its own event date.</p>
    <div className="month-bars">{monthly.map(row => <div key={row.month}><span>{row.month}</span>
      <span className="month-track"><i style={{ width: (100 * row.booked / peak) + "%" }} /></span><strong>{usd(row.booked)}</strong></div>)}</div>
    <h3>Accepted orders</h3>
    {bookings.length ? <div className="report-table"><table><thead><tr><th>Order</th><th>Part</th><th>Booking month</th><th>Booked sales</th></tr></thead>
      <tbody>{bookings.map(booking => <tr key={booking.order}><td>{booking.order}</td><td>{booking.part}</td><td>{booking.month}</td><td>{usd(booking.amount)}</td></tr>)}</tbody></table></div>
      : <p className="muted">No orders were accepted in this period.</p>}
  </section>;
}
