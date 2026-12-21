import {drawerVisit,compareCpi} from "./drawer.mjs";
import {shiftMonth} from "./model.mjs";
import {displayPoint} from "./watch-model.mjs";
import {through,observedBy,receipts, revision, sectors, csv, comparisons} from './model.mjs';
import {get,node,short,rate,signed,timeline} from './charts.mjs';
const monthName = month => new Intl.DateTimeFormat('en-CA', {month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));

function option(value, content) {
  return new Option(content, value);
}
// The paper roll mirrors the same observations and cutoff as the full chart.
// The horizontal rule is zero. A single observation gets a dot, never a line.
function printRate(rows,key) {
  const label={all:'GDP',goods:'GOODS',services:'SERVICES'}[get('sector').value];
  const month=get('tape-month');
  month.textContent=label+' · '+short(key);
  month.setAttribute('font-size',Math.min(14,222/month.textContent.length));
  get('tape-rate').textContent=rate(rows.at(-1).value);
  const trace=get('tape-trace');
  trace.replaceChildren();
  function mark(tag,attrs) {
    const item=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attrs))item.setAttribute(name,value);
    trace.append(item);
  }
  const bound=Math.max(.1,...rows.map(r=>Math.abs(r.value)));
  const dates=rows.map((r,i)=>[rows.length===1?211:151+120*i/(rows.length-1),116-18*r.value/bound]);
  mark('path',{d:'M146 116H276',stroke:'#889aa9','stroke-width':1.5});
  if(dates.length>1)mark('polyline',{points:dates.map(p=>p.join(',')).join(' '),stroke:'#1e4167','stroke-width':3,'stroke-linejoin':'round'});
  dates.forEach(([cx,cy])=>mark('circle',{cx,cy,r:3.5,fill:'#dc472e',stroke:'#551e1e'}));
}

async function init() {
  const response = await fetch('./receipts.json');
  if (!response.ok) throw new Error('archive unavailable');
  const archive = await response.json();
  let grouped, series, visit, complete;
  const year=get('compare-year');
  for(const yr of new Set(comparisons(receipts(archive.releases,'all')).map(r=>r.month.slice(0,4))))
    year.add(new Option(yr,yr));
  const chosenYear=new URL(location.href).searchParams.get('compareYear');
  if([...year.options].some(o=>o.value===chosenYear))year.value=chosenYear;
  function resetVisit(){
    if (!visit) return;
    visit=null;
    get("drawer").hidden=true;
    const url=new URL(location.href);
    for (const k of ["period","captured","from","pin","card"]) url.searchParams.delete(k);
    history.replaceState(null,"",url);
  }
  function showVisit(item,rows){
    const {period, captured, back}=visit;
    const {current, prior, change}=compareCpi(rows,period);
    get("drawer-title").textContent=item.definition.geography+" · "+monthName(period);
    get("drawer-time").textContent="All-items CPI · v"+visit.id+" · Data Drawer captured "+
      captured.replace("T"," ").replace("Z"," UTC")+".";
    get("drawer-readings").replaceChildren(...[prior,current].map((point,i)=>{
      const box=node("div");
      box.append(node("span",short(shiftMonth(period,i ? 0 : -12))),
        node("strong",point?.value!=null ? displayPoint(point,"").trim() : "Unavailable"),
        node("small",point ? "Saved "+new Date(point.observed_at).toISOString().slice(0,19).replace("T"," ")+" UTC" : "No version saved by then"));
      return box;
    }));
    get("drawer-result").textContent=change===null ?
      "The two index levels needed for a year-over-year comparison were not both available at that time." :
      "Annual change "+rate(change)+" · Divide the later index by the earlier one, subtract 1 and multiply by 100. The index averaged 100 in 2002.";
    get("drawer-back").href=back;
    get("drawer-share").href=location.href;
    get("drawer").hidden=false;
  }
  const cutoff=get('asof'), menu=get('observed-series');
  cutoff.min=archive.releases.map(r=>r.published).sort()[0];
  function drawObserved(){
    if(!series)return;
    const item=series[menu.value], rows=observedBy(item,cutoff.value,visit?.captured);
    if(visit)showVisit(item,rows);
    get('observed-note').textContent='Vector '+menu.value+' · '+(visit?.captured||cutoff.value||'Full archive')+' · '+(rows.length?rows.length+' periods':'No versions saved by this date');
    get('observed-table').href='https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid='+item.definition.table+'01';
    get('observed-body').replaceChildren(...rows.map(([month,r])=>{
      const tr=document.createElement('tr');
      if (visit && month === visit.period+"-01") tr.setAttribute("aria-current","true");
      for(const v of [month,displayPoint(r,item.definition.unit),r.observed_at.slice(0,10)])tr.insertCell().textContent=v;
      return tr;
    }));
  }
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
    printRate(rows,key);
    const issues=complete.get(key);
    const current=rows.length-1;
    get('replay-status').textContent='Table '+rows.length+' of '+issues.length+' for '+short(key);
    function step(id,index) {
      const button=get(id), target=issues[index];
      button.disabled=!target || index===current;
      button.title=button.disabled?'':target.published;
      button.onclick=()=>{
        if(button.disabled)return;
        cutoff.value=target.published;
        cutoff.onchange();
        if(button.disabled){
          const next=id==='next-issue'?'prev-issue':'next-issue';
          get(next).focus({preventScroll:true});
        }
      };
    }
    step('initial-issue',0);
    step('prev-issue',current-1);
    step('next-issue',current+1);
    timeline(rows,monthName(key));
    const derived=rows.filter(r=>r.derived);
    get('origin').textContent=derived.length?
      'Rows marked “From levels” use the two consecutive monthly GDP levels from that release of StatCan table 36-10-0491-01. Growth is the percentage change, rounded to one decimal. Other rows use printed rates from The Daily.':
      'These rates come directly from Statistics Canada’s published monthly tables.';
    get('ledger').replaceChildren(...rows.map(row=>{
      const tr=document.createElement('tr');
      for (const value of [row.published, rate(row.value), row.initial ? 'Preliminary' : 'Later release']) tr.insertCell().textContent=value;
      const a=document.createElement('a'); a.href=row.table; a.textContent=row.derived?'From levels · v'+row.vector+' ↗':'Open table ↗';
      tr.insertCell().append(a);
      if(row.derived){
        const detail=node('details');
        detail.append(node('summary','See calculation'),node('p','('+row.levels[1].toLocaleString('en-CA')+' ÷ '+row.levels[0].toLocaleString('en-CA')+' − 1) × 100 = '+rate(row.value)+'. Levels in millions of chained dollars, seasonally adjusted at annual rates.'));
        tr.lastElementChild.append(detail);
      }
      return tr;
    }));
    const url=new URL(location.href); if(cutoff.value)url.searchParams.set('asof',cutoff.value);else url.searchParams.delete('asof');
    if(menu.value)url.searchParams.set('vectorAt',menu.value);
    drawObserved();
    url.searchParams.set('month',key); url.searchParams.set('sector',get('sector').value); history.replaceState(null,'',url);
    url.hash='estimate';get('share').href=url;
    url.hash='compare';get('compare-share').href=url;
    for(const b of get('ranking').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.month===key);
  }
  function group(initialMonth) {
    if(!cutoff.validity.valid)cutoff.value=cutoff.min;
    const selected=through(archive.releases,cutoff.value);
    get('cut-note').textContent=(cutoff.value?'Through '+cutoff.value:'Full archive')+' · Last included GDP release '+selected.map(r=>r.published).sort().at(-1)+'. Charts, rankings and the selected history download use this cutoff.';
    complete = receipts(archive.releases,get('sector').value);
    grouped = receipts(selected, get('sector').value);
    const months=[...grouped.keys()].sort().reverse();
    get('month').replaceChildren(...months.map(m=>option(m,monthName(m))));
    const ranking=comparisons(grouped).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
    get('month').value = grouped.has(initialMonth) ? initialMonth : (ranking[0]?.month ?? months[0]);
    overview();
    draw();
  }
  function overview() {
    const all=comparisons(grouped).filter(r=>!year.value||r.month.slice(0,4)===year.value),n=all.length;
    const up=all.filter(r=>r.diff>0).length,down=all.filter(r=>r.diff<0).length;
    get('tally').textContent=sectors[get('sector').value]+(year.value?' · '+year.value:'')+' · '+n+' comparable months. '+up+' ended higher, '+down+' lower and '+(n-up-down)+' matched their first figure. Growth and decline switched places in '+all.filter(r=>r.flip).length+' of these months.';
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
    get('empty').textContent=shown.length?'pp means percentage points. The first and latest dots overlap when the two estimates match.':'No matching months. Try all years, another filter or a later cutoff.';
  }
  year.onchange=get('sort').onchange=get('filter').onchange=()=>{
    const url=new URL(location.href);
    for(const id of ['filter','sort'])url.searchParams.set(id,get(id).value);
    if(year.value)url.searchParams.set('compareYear',year.value);
    else url.searchParams.delete('compareYear');
    url.hash='estimate';
    get('share').href=url;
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
  cutoff.value=params.get('asof')||'';
  cutoff.onchange=()=>{resetVisit();group(get('month').value)};
  get('today').onclick=()=>{cutoff.value='';cutoff.onchange()};
  group(params.get('month'));
  fetch('./watchlist.json').then(r=>r.json()).then(d=>{
    series=d.series;
    menu.replaceChildren(...Object.entries(series).map(([id,s])=>option(id,s.definition.label)));
    if(Object.hasOwn(series,params.get('vectorAt')))menu.value=params.get('vectorAt');
    visit=drawerVisit(params,series);
    menu.onchange=()=>{resetVisit();draw();};
    drawObserved();
    if(location.hash==="#observed") get("observed").scrollIntoView();
  }).catch(()=>{get('observed-note').textContent='The saved series could not be opened.'});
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
