export const sectors = {all: 'All industries', goods: 'Goods-producing industries', services: 'Services-producing industries'};

export function shiftMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function receipts(releases, sector) {
  const months = new Map();
  for (const release of [...releases].sort((a,b) => a.published.localeCompare(b.published))) {
    release.series[sector].forEach((value, index, values) => {
      const month = shiftMonth(release.month, index + 1 - values.length);
      if (!months.has(month)) months.set(month, []);
      months.get(month).push({month, value, initial: month === release.month, published: release.published, table: release.table,
        derived:release.method==='derived', vector:release.vectors?.[sector],
        levels:release.levels?.[sector]?.slice(index,index+2)});
    });
  }
  return months;
}

export function revision(rows) {
  const initial = rows.find(row => row.initial);
  return initial && rows.length > 1 ? Math.round((rows.at(-1).value - initial.value) * 10) / 10 : null;
}

export function csv(rows) {
  return ['reference_month,sector,released,stage,monthly_growth_percent,source_table', ...rows.map(r =>
    [r.month, r.sector, r.published, r.initial ? 'first table' : 'later table', r.value.toFixed(1), r.table].join(',')
  )].join('\r\n') + '\r\n';
}

// Compare only months whose original and at least one later table were saved.
export function comparisons(grouped) {
  return Array.from(grouped, ([month, rows]) => {
    const diff = revision(rows);
    if (diff === null) return null;
    const first = rows.find(r=>r.initial).value, last = rows.at(-1).value;
    return {month,first,last,diff,flip:first*last<0,
      returned:diff===0 && rows.some(r=>r.value!==first)};
  }).filter(Boolean).reverse();
}

export function regionalSeries(series) {
  const regions = new Map();
  for (const s of Object.values(series)) {
    const {table,geography} = s.definition;
    const kind = {'18100004':'prices','14100223':'pay'}[table];
    if (!kind || !geography || s.local || s.active===false) continue;
    if (!regions.has(geography)) regions.set(geography,{});
    regions.get(geography)[kind] = s;
  }
  return regions;
}

function pair(series,month) {
  const point = key=>series?.history[key+'-01']?.at(-1);
  const now=point(month),then=point(shiftMonth(month,-12));
  const valid=p=>Number.isFinite(p?.value) && p.scalar===0 && p.value>0;
  const rate=valid(now)&&valid(then)?(now.value/then.value-1)*100:null;
  return {now,then,rate};
}

export function annualChanges(region) {
  const dates = Object.values(region).flatMap(s=>Object.keys(s.history)).sort();
  if (!dates.length) return [];
  const end=dates.at(-1).slice(0,7), rows=[];
  for (let m=shiftMonth(dates[0].slice(0,7),12); m<=end; m=shiftMonth(m,1)) {
    rows.push({month:m,prices:pair(region.prices,m),pay:pair(region.pay,m)});
  }
  return rows;
}

// GDP uses bulletin publication dates. A monitored vector can only be reconstructed
// from the time we first saved a version, even if the underlying month is much older.
export function through(releases, day) {
  return releases.filter(r=>!day || r.published<=day);
}
export function observedBy(series, day, exact = null) {
  return Object.entries(series.history).map(([month,rows])=>[
    month,rows.filter(r=>exact ? Date.parse(r.observed_at)<=Date.parse(exact) : !day||r.observed_at.slice(0,10)<=day).at(-1)
  ]).filter(([,row])=>row).sort(([a],[b])=>b.localeCompare(a));
}
