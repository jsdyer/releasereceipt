import {receipts, revision, sectors, csv, comparisons} from './model.mjs';
import {get,node,short,rate,signed,timeline} from './charts.mjs';
const monthName = month => new Intl.DateTimeFormat('en-CA', {month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));

function option(value, content) {
  return new Option(content, value);
}
async function init() {
  const response = await fetch('./receipts.json');
  if (!response.ok) throw new Error('archive unavailable');
  const archive = await response.json();
  let grouped;
  function draw() {
    const key = get('month').value;
    const rows = grouped.get(key);
    const first = rows.find(row=>row.initial);
    const latest = rows.at(-1);
    const diff = revision(rows);
    get('selection').textContent = monthName(key)+' · '+sectors[get('sector').value];
    get('first-date').textContent = first?.published || '';
    get('latest-date').textContent = latest.published;
    get('first').textContent = first ? rate(first.value) : 'Outside archive';
    get('latest').textContent = rate(latest.value);
    get('difference').textContent = diff === null ? '—' : signed(diff)+' pp';
    get('interpretation').textContent = diff === null ? (first ? 'Only the first table is available so far.' : 'The first publication predates this archive. Later tables are still available.') : diff === 0 ? 'The latest figure matches the first published rate at the precision shown.' : 'The growth estimate moved '+(diff>0 ? 'up ' : 'down ')+Math.abs(diff).toFixed(1)+' percentage points between these releases.';
    if(diff===0 && rows.some(r=>r.value!==latest.value))get('interpretation').textContent+=' It changed in between and came back.';
    if(first && first.value*latest.value<0)get('interpretation').textContent+=first.value>0?' Reported growth became a decline.':' A reported decline became growth.';
    timeline(rows,monthName(key));
    get('ledger').replaceChildren(...rows.map(row=>{
      const tr=document.createElement('tr');
      for (const value of [row.published, rate(row.value), row.initial ? 'Preliminary' : 'Later release']) tr.insertCell().textContent=value;
      const a=document.createElement('a'); a.href=row.table; a.textContent='Open table ↗'; tr.insertCell().append(a); return tr;
    }));
    const url=new URL(location.href); url.searchParams.set('month',key); url.searchParams.set('sector',get('sector').value); history.replaceState(null,'',url);
    url.hash='estimate';get('share').href=url;
    url.hash='compare';get('compare-share').href=url;
    for(const b of get('ranking').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.month===key);
  }
  function group(initialMonth) {
    grouped = receipts(archive.releases, get('sector').value);
    const months=[...grouped.keys()].sort().reverse();
    get('month').replaceChildren(...months.map(m=>option(m,monthName(m))));
    const ranking=comparisons(grouped).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
    get('month').value = grouped.has(initialMonth) ? initialMonth : (ranking[0]?.month ?? months[0]);
    overview();
    draw();
  }
  function overview() {
    const all=comparisons(grouped),n=all.length;
    const up=all.filter(r=>r.diff>0).length,down=all.filter(r=>r.diff<0).length;
    get('tally').textContent=sectors[get('sector').value]+' · '+n+' comparable months. '+up+' ended higher, '+down+' lower and '+(n-up-down)+' matched their first figure. Growth and decline switched places in '+all.filter(r=>r.flip).length+' of these months.';
    const filter=get('filter').value;
    const shown=all.filter(r=>filter==='all'||(filter==='up'?r.diff>0:filter==='down'?r.diff<0:r[filter]));
    if(get('sort').value==='size')shown.sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
    const bound=Math.max(.1,...all.flatMap(r=>[Math.abs(r.first),Math.abs(r.last)]));
    const pos=v=>50+45*v/bound;
    get('ranking').replaceChildren(...shown.map(r=>{
      const li=node('li'),b=node('button'),track=node('span'),line=node('span');
      b.dataset.month=r.month;
      b.setAttribute('aria-pressed',r.month===get('month').value);
      track.className='track';track.setAttribute('aria-hidden','true');
      line.style.left=Math.min(pos(r.first),pos(r.last))+'%';
      line.style.width=Math.abs(pos(r.first)-pos(r.last))+'%';
      track.append(line);
      for(const [shape,value] of [['start',r.first],['finish',r.last]]) {
        const mark=node('i');mark.className=shape;mark.style.left=pos(value)+'%';track.append(mark);
      }
      b.append(node('strong',short(r.month)),track,node('span',rate(r.first)+' → '+rate(r.last)),
        node('span',signed(r.diff)+' pp'+(r.flip?' · Reversed':r.returned?' · Came back':'')));
      b.onclick=()=>{get('month').value=r.month;draw();history.replaceState(null,'',get('share').href);get('selection').focus();get('estimate').scrollIntoView();};
      li.append(b);return li;
    }));
    get('empty').textContent=shown.length?'pp means percentage points. The first and latest dots overlap when the two estimates match.':'No months match this filter. Try another group or show all comparable months.';
  }
  get('sort').onchange=get('filter').onchange=()=>{
    const url=new URL(location.href);
    for(const id of ['filter','sort'])url.searchParams.set(id,get(id).value);
    url.hash='compare';
    history.replaceState(null,'',url);
    get('compare-share').href=url;
    overview();
  };
  const params=new URL(location.href).searchParams;
  for(const id of ['filter','sort']){
    if([...get(id).options].some(o=>o.value===params.get(id)))get(id).value=params.get(id);
  }
  if (Object.hasOwn(sectors,params.get('sector'))) get('sector').value=params.get('sector');
  group(params.get('month'));
  function selectGDP() {
    const url=new URL(location.href);
    url.hash='estimate';
    history.replaceState(null,'',url);
  }
  get('month').addEventListener('change',()=>{selectGDP();draw();});
  get('sector').addEventListener('change',()=>{selectGDP();group(get('month').value);});
  get('download').addEventListener('click',()=>{
    const sector=get('sector').value, month=get('month').value;
    const text=csv(grouped.get(month).map(row=>({...row,sector})));
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a'); a.href=url; a.download='gdp-'+month+'-'+sector+'.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  const dates=archive.releases.map(r=>r.published).sort();
  get('status').textContent=dates.length+' Statistics Canada releases · '+dates[0]+' through '+dates.at(-1)+' · Source checked '+archive.checked;
  get('explorer').hidden=false;
  const target=location.hash.slice(1);
  if(['estimate','compare','trail','watchlist','pay-prices'].includes(target))get(target).scrollIntoView();
}
init().catch(()=>{get('status').textContent='The release archive could not be loaded. Reload or report an issue below.';});
