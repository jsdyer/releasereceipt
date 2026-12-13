import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {shiftMonth, receipts, revision, csv} from '../web/model.mjs';
const source=JSON.parse(readFileSync(new URL('../web/receipts.json',import.meta.url))).releases;
test('calendar offsets cross January and use UTC',()=>assert.equal(shiftMonth('2026-03',-5),'2025-10'));
test('June 2026 links its first and two later source tables',()=>{
 const rows=receipts(source,'all').get('2026-06').filter(row=>row.published<='2026-10-30');
 assert.deepEqual(rows.map(r=>r.value),[0.3,0.4,0.4]); assert.equal(revision(rows),0.1);
 assert.equal(revision(rows.slice(1)),null); assert.equal(revision(rows.slice(0,1)),null);
 assert.match(csv(rows.map(r=>({...r,sector:'all'}))),/2026-06,all,2026-08-28,first table,0.3,https:/);
});

import {comparisons,annualChanges,regionalSeries} from '../web/model.mjs';
test('a reversal, a return and an unavailable first estimate are different',()=>{
 const rows=comparisons(receipts(source,'goods'));
 const jan=rows.find(r=>r.month==='2026-01');
 assert.equal(jan.flip,true);
 assert.equal(jan.diff,-.3);
 assert.equal(rows.find(r=>r.month==='2025-11').returned,true);
 assert.equal(rows.some(r=>r.month==='2025-03'),true);
 assert.equal(rows.some(r=>r.month==='2014-07'),false);
 assert.equal(receipts(source,'all').get('2020-04').filter(r=>r.derived).length,6);
 const zero=comparisons(new Map([['2026-01',[{initial:true,value:-1},{value:0}]]]));
 assert.equal(zero[0].flip,false);
});
test('year-over-year changes use the latest matching month and retain holes',()=>{
 const point=value=>({value,scalar:0});
 const prices={definition:{table:'18100004',geography:'Example'},history:{
  '2024-01-01':[point(99),point(100)],'2025-01-01':[point(104)],
  '2025-03-01':[point(null)],'2024-03-01':[point(101)]
 }};
 const region=regionalSeries({prices,local:{...prices,local:true}}).get('Example');
 const rows=annualChanges(region);
 assert.deepEqual(rows.map(r=>r.month),['2025-01','2025-02','2025-03']);
 assert.equal(rows[0].prices.rate.toFixed(1),'4.0');
 assert.equal(rows[0].pay.rate,null);
 assert.equal(rows[1].prices.rate,null);
 assert.equal(rows[2].prices.rate,null);
});

import {through,observedBy} from '../web/model.mjs';
test('cutoff includes the day and never backdates later observations',()=>{
 assert.equal(through([{published:'2026-03-01'},{published:'2026-04-01'}],'2026-03-01').length,1);
 const s={history:{jan:[{observed_at:'2026-03-10T01:00Z',value:1},{observed_at:'2026-03-20T01:00Z',value:2}]}};
 assert.deepEqual(observedBy(s,'2026-03-09'),[]);
 assert.equal(observedBy(s,'2026-03-10')[0][1].value,1);
});
