import {annualChanges,regionalSeries,shiftMonth} from './model.mjs';
import {displayPoint} from './watch-model.mjs';

export const get=id=>document.getElementById(id);
export function node(tag,text='') {
  const e=document.createElement(tag);
  e.textContent=text;
  return e;
}
const pine='#116450',rust='#a54018',ink='#253c3c';
const monthFmt=new Intl.DateTimeFormat('en-CA',{month:'short',year:'numeric',timeZone:'UTC'});
export const short=m=>monthFmt.format(new Date(m+'-01T00:00:00Z'));
export const signed=n=>(n>0?'+':'')+n.toFixed(1);
export const rate=n=>n===null?'—':signed(n)+'%';
function svg(tag,attrs,text='') {
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  e.textContent=text;
  return e;
}

// Plot one category per release or calendar month. Nulls always break the path.
export function plot(host,labels,lines,selected,pick) {
  host.paint=()=>{
    const w=host.clientWidth;
    if (!w) return;
    const h=235,left=52,right=w-33,top=18,bottom=h-36;
    const values=lines.flatMap(l=>l.values).filter(Number.isFinite);
    const lo=Math.min(0,...values),hi=Math.max(0,...values);
    const raw=(hi-lo)/4||.1;
    const power=10**Math.floor(Math.log10(raw));
    const step=Math.max(.1,[1,2,5,10].find(v=>v*power>=raw-1e-10)*power);
    const low=Math.floor(lo/step+1e-9),high=Math.max(low+1,Math.ceil(hi/step-1e-9));
    const x=i=>labels.length>1?left+i*(right-left)/(labels.length-1):(left+right)/2;
    const y=v=>bottom-(v/step-low)*(bottom-top)/(high-low);
    const root=svg('svg',{width:w,height:h,'aria-hidden':'true'});
    for(let tick=low;tick<=high;tick++){
      const v=tick*step,py=y(v);
      root.append(svg('line',{x1:left-5,x2:right+6,y1:py,y2:py,stroke:tick?'#d2dcd5':'#647870'}),
        svg('text',{x:left-10,y:py+4,'text-anchor':'end',fill:ink},+v.toFixed(2)+'%'));
    }
    if(selected>=0)root.append(svg('line',{x1:x(selected),x2:x(selected),y1:top-6,y2:bottom+6,stroke:ink,'stroke-dasharray':'3 4'}));
    const stride=Math.max(1,Math.ceil((labels.length-1)/Math.max(1,Math.floor((right-left)/84))));
    labels.forEach((label,i)=>{
      if(i===labels.length-1||i===0||(!(i%stride)&&x(labels.length-1)-x(i)>65))
        root.append(svg('text',{x:x(i),y:h-10,'text-anchor':'middle',fill:ink},label));
    });
    for(const line of lines){
      const color=line.diamond?rust:pine;
      const d=line.values.map((v,i)=>v===null?'':(i&&line.values[i-1]!==null?'L':'M')+x(i)+' '+y(v)).join(' ');
      if(d.trim())root.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':line.diamond?'7 4':'none'}));
      line.values.forEach((v,i)=>{
        if(v===null)return;
        const r=i===selected?6:3.5,cx=x(i),cy=y(v);
        root.append(line.diamond?svg('rect',{x:cx-r,y:cy-r,width:r*2,height:r*2,transform:'rotate(45 '+cx+' '+cy+')',fill:'#fff',stroke:color,'stroke-width':2}):svg('circle',{cx,cy,r,fill:color,stroke:'white','stroke-width':1.2}));
      });
    }
    root.onclick=e=>{
      if(!labels.length)return;
      const i=Math.round((e.clientX-root.getBoundingClientRect().left-left)/(right-left)*(labels.length-1));
      pick(Math.max(0,Math.min(labels.length-1,i)));
    };
    host.replaceChildren(root);
  };
  host.paint();
}
const resize=new ResizeObserver(entries=>entries.forEach(({target})=>target.paint?.()));
document.querySelectorAll('.plot').forEach(e=>resize.observe(e));

export function timeline(rows,month) {
  const title=get('trail-title'),steps=get('issues');
  title.textContent='How the '+month+' estimate changed';
  get('trail-note').textContent='Each dot shows a new estimate of the same month’s GDP growth. Choose a release to see its source.';
  const labels=rows.map(r=>short(r.published.slice(0,7)));
  function pick(i) {
    const row=rows[i],link=node('a','Open the published table ↗');
    link.href=row.table;
    [...steps.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
    const diff=i?Math.round((row.value-rows[i-1].value)*10)/10:0;
    const change=i?(diff?signed(diff)+' percentage points since the previous table':'unchanged since the previous table'):(row.initial?'first regular estimate':'first available in this archive');
    get('issue').replaceChildren(row.published+' · '+rate(row.value)+' · '+change+' · ',link);
    plot(get('trail-chart'),labels,[{values:rows.map(r=>r.value)}],i,pick);
  }
  steps.replaceChildren(...rows.map((row,i)=>{
    const b=node('button',labels[i]+' · '+rate(row.value));
    b.onclick=()=>pick(i);
    return b;
  }));
  pick(rows.length-1);
}

function tr(tag,values) {
  const row=node('tr');
  for(const value of values) {
    const cell=node(tag);
    cell.append(value);
    row.append(cell);
  }
  return row;
}

export function costChart(series) {
  const regions=regionalSeries(series),region=get('region'),period=get('pay-month');
  const params=new URL(location.href).searchParams;
  region.replaceChildren(...[...regions.keys()].map(k=>new Option(k,k)));
  if(regions.has(params.get('region')))region.value=params.get('region');
  else if(regions.has('Canada'))region.value='Canada';
  let rows;
  function draw(update=false) {
    const pair=regions.get(region.value),index=rows.findIndex(r=>r.month===period.value);
    if (index<0)return;
    const r=rows[index],a=r.pay.rate,b=r.prices.rate;
    plot(get('pay-chart'),rows.map(r=>short(r.month)),[
      {values:rows.map(r=>r.pay.rate)},{values:rows.map(r=>r.prices.rate),diamond:true}
    ],index,i=>{period.value=rows[i].month;draw(true);});
    const gap=a===null||b===null?null:a-b;
    const summary=!pair.pay?(b===null?'No annual comparison is available.':'Consumer prices changed by '+rate(b)+' over the year.'):gap===null?'A pay and price comparison needs both rates for this month.':
      Math.abs(gap)<.05?'The two rates were within 0.05 percentage points.':
      (gap>0?'Earnings growth exceeded inflation by ':'Inflation exceeded earnings growth by ')+Math.abs(gap).toFixed(1)+' percentage points.';
    get('pay-summary').textContent=region.value+' · '+short(r.month)+' · '+summary;
    const keys=['pay','prices'].filter(k=>pair[k]);
    const links=keys.map(k=>{
      const link=node('a',k==='pay'?'Weekly earnings':'All-items CPI');
      link.href='https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid='+pair[k].definition.table+'01';
      return link;
    });
    function fmt(k,p){
      if(!p)return '—';
      const text=displayPoint(p,pair[k].definition.unit);
      if(!Number.isFinite(p.value)||p.scalar)return text;
      const flag=text.includes(' (')?text.slice(text.indexOf(' (')):'';
      return (k==='pay'?p.value.toLocaleString('en-CA',{style:'currency',currency:'CAD'}):p.value.toFixed(1))+flag;
    }
    get('pay-head').replaceChildren(tr('th',['Period',...links]));
    get('pay-values').replaceChildren(
      tr('td',[short(shiftMonth(r.month,-12)),...keys.map(k=>fmt(k,r[k].then))]),
      tr('td',[short(r.month),...keys.map(k=>fmt(k,r[k].now))]),
      tr('td',['Change',...keys.map(k=>rate(r[k].rate))]));
    get('pay-key').hidden=!pair.pay;
    get('pay-note').textContent=(pair.pay?'':'Only CPI is tracked for this capital. ')+
      'Select a month or tap the chart. Each point uses the latest saved figures for that month and a year earlier. A gap means a figure is missing.';
    const link=new URL('./',location.href);
    link.searchParams.set('region',region.value);
    link.searchParams.set('period',period.value);
    link.hash='pay-prices';
    get('pay-share').href=link;
    if(update){
      const url=new URL(location.href);
      url.searchParams.set('region',region.value);
      url.searchParams.set('period',period.value);
      url.hash='pay-prices';
      history.replaceState(null,'',url);
    }
  }
  function select(month,update) {
    const pair=regions.get(region.value);
    rows=annualChanges(pair);
    period.replaceChildren(...[...rows].reverse().map(r=>new Option(short(r.month),r.month)));
    const common=rows.filter(r=>r.prices.rate!==null&&(!pair.pay||r.pay.rate!==null)).at(-1);
    if(rows.some(r=>r.month===month))period.value=month;
    else if(common)period.value=common.month;
    get('annual').replaceChildren(...[...rows].reverse().map(r=>tr('td',[short(r.month),rate(r.pay.rate),rate(r.prices.rate)])));
    draw(update);
  }
  if(!regions.size)return;
  get('pay-prices').hidden=false;
  select(params.get('period'),false);
  region.onchange=()=>select(period.value,true);
  period.onchange=()=>draw(true);
  if(location.hash==='#pay-prices')get('pay-prices').scrollIntoView();
}
