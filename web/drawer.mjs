import {shiftMonth} from "./model.mjs";

// Local CPI aliases for the exact all-items vectors in both catalogues.
export const drawerIds = {
  "41692327": "CA-AB",
  "41692462": "CA-BC",
  "41692055": "CA-MB",
  "41691648": "CA-NB",
  "41691244": "CA-NL",
  "41691513": "CA-NS",
  "41691919": "CA-ON",
  "41691379": "CA-PE",
  "41691783": "CA-QC",
  "41692191": "CA-SK",
  "41713432": "CA-YFB",
  "41692598": "CA-YXY",
  "41692722": "CA-YZF",
  "41690973": "CAN"
};
const month = /^\d{4}-(0[1-9]|1[0-2])$/;

export function drawerVisit(query, series) {
  const id = query.get("vectorAt"), period = query.get("period"), captured = query.get("captured");
  if (!Object.hasOwn(drawerIds, id) || series[id]?.definition.table !== "18100004" ||
      String(series[id].definition.vector) !== id || !month.test(period) || period < "2023-11" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(captured) || !Number.isFinite(Date.parse(captured)) ||
      new Date(captured).toISOString().replace(".000Z", "Z") !== captured ||
      period > captured.slice(0,7)) return null;
  const from = query.get("from"), card = query.get("card"), pin = query.get("pin");
  // No arbitrary return URLs. The originating chart can only be opened inside Data Drawer.
  const chart = /^[a-z0-9-]{1,80}$/.test(card || "");
  const params = new URLSearchParams(chart
    ? {card, at: period, ...(month.test(pin) ? {pin} : {})}
    : {drawer:"localcpi", id:drawerIds[id], from:month.test(from) && from <= period ? from : period, to:period});
  return {id, period, captured, back: "/datadrawer/?" + params + (chart ? "" : "#explore")};
}

// Use the archived snapshots, including their time of day. An earlier StatCan
// publication date cannot tell us which version our own archive contained.
export function compareCpi(rows, period) {
  const byMonth = new Map(rows);
  const current = byMonth.get(period + "-01");
  const prior = byMonth.get(shiftMonth(period, -12) + "-01");
  const valid = p => p?.scalar === 0 && p.status === 0 && Number.isFinite(p.value) && p.value > 0;
  if (!valid(current) || !valid(prior)) return {current, prior, change:null};
  const raw = 100 * (current.value - prior.value) / prior.value;
  return {current, prior, change:Math.sign(raw) * Math.round(Math.abs(raw) * 10 + 1e-10) / 10};
}
