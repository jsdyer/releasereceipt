import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawerIds, drawerVisit, compareCpi} from "../web/drawer.mjs";
import {observedBy} from "../web/model.mjs";
const {series} = JSON.parse(readFileSync("web/watchlist.json"));
const sample = {vectorAt:"41691513", period:"2026-10", captured:"2026-12-13T04:35:19Z"};
const visit = params => drawerVisit(new URLSearchParams({...sample,...params}), series);
test("Every paired CPI vector exists and returns to the same date and geography",()=>{
  for(const [vectorAt,id] of Object.entries(drawerIds)){
    const back = new URL(visit({vectorAt,from:"2025-10"}).back, "https://coolcode.ca/");
    assert.equal(back.pathname,"/datadrawer/");
    assert.deepEqual(Object.fromEntries(back.searchParams),{drawer:"localcpi",id,from:"2025-10",to:"2026-10"});
    assert.match(series[vectorAt].definition.label,/^All-items CPI/);
  }
  const v = visit({card:"p-abc123", pin:"2025-08"});
  assert.equal(v.back,"/datadrawer/?card=p-abc123&at=2026-10&pin=2025-08");
  assert.ok(visit({card:"//bad.example",from:"2027-01"}).back.startsWith("/datadrawer/?drawer=localcpi"));
});
test("Earnings, invalid months and impossible instants cannot open CPI receipts",()=>{
 for (const bad of [{vectorAt:"79311153"},{period:"2026-13"},{period:"2027-01"},{captured:"2026-12-12"},{captured:"2026-11-31T22:00:00Z"}]) assert.equal(visit(bad),null);
});
test("An observation later on the same day must stay hidden",()=>{
 const row=(value,min)=>({value,scalar:0,status:0,observed_at:"2026-12-13T04:"+min+":19+00:00"});
 const stub={history:{"2026-10-01":[row(178.8,35),row(179.7,36)], "2025-10-01":[row(168.8,29)]}};
 const rows=observedBy(stub,"",sample.captured);
 assert.equal(compareCpi(rows,"2026-10").change,5.9);
 assert.equal(compareCpi(rows.slice(0,1),"2026-10").change,null);
 assert.equal(observedBy(stub,"2026-12-13")[0][1].value,179.7);
});
