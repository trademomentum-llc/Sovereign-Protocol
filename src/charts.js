import {copy,localize} from './content.js';
export function mountCharts(){
'use strict';
const {dataset,paths}=window.FLOW_DATA;
const names=Object.fromEntries(dataset.nodes.map(n=>[n.id,n.name]));
const ns='http://www.w3.org/2000/svg';
const num=n=>n.toLocaleString('en-US');

const sharedPalette={nodes:['#00aaff','#4caf50','#ffc107','#f44336','#9a9aab','#69d2e7','#a8c686','#e79cc1'],flows:['#76c9ef','#8fcfa0','#f6d976','#ef9a92','#c2c2cf','#a4e3ef','#c4dcb0','#efc0da']};
const palettes={arc:sharedPalette,time:sharedPalette,banks:sharedPalette};
const colors=sharedPalette.nodes;
const nodeById=Object.fromEntries(dataset.nodes.map(n=>[n.id,n]));
function colorIndexFor(id){if(nodeById[id])return nodeById[id].colorIndex??0;for(const part of String(id).split('~'))if(nodeById[part])return nodeById[part].colorIndex??0;return 0;}
function colorForId(id){return colors[colorIndexFor(id)%colors.length];}
const channelPaletteIndex=Object.fromEntries(dataset.nodes.filter(n=>n.stage===0).map(n=>[n.id,colorIndexFor(n.id)]));
const categoryPaletteIndex=Object.fromEntries(dataset.nodes.filter(n=>n.primitiveId).map(n=>[n.id,colorIndexFor(n.id)]));
function atlasPaletteIndex(n){return colorIndexFor(n.id)%colors.length;}

const ribbonOpacity=.8;
function ribbonInk(hex){const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return '#'+rgb.map(v=>Math.max(0,Math.round((v-255*(1-ribbonOpacity))/ribbonOpacity)).toString(16).padStart(2,'0')).join('');}

const tooltip=document.querySelector('#tooltip');
let month='2025-11';
const fixedRanks=new Map();
function el(tag,attrs={},parent){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(parent)parent.append(n);return n;}

function neutral(color){
 const h=color.replace('#','');
 if(!/^[0-9a-f]{6}$/i.test(h))return color;
 const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
 const v=Math.round(.2126*r+.7152*g+.0722*b).toString(16).padStart(2,'0');
 return '#'+v.repeat(3);
}
function text(svg,x,y,str,size=12,fill='#454b49',attrs={}){const n=el('text',{x,y,...attrs,'font-size':size<=12?12:size<=20?16:24,fill:neutral(fill),'font-family':'Flow Sans, sans-serif'},svg);n.textContent=localize(str);return n;}
function line(svg,x1,y1,x2,y2,color='#d1d5cd'){el('line',{x1,y1,x2,y2,stroke:neutral(color),'stroke-width':1},svg);}
function base(id,h,bg){const box=document.getElementById(id);box.replaceChildren();const svg=el('svg',{viewBox:`0 0 1100 ${h}`,xmlns:ns,role:'img','aria-label':box.closest('section').getAttribute('aria-label')},box);el('rect',{width:1100,height:h,fill:bg},svg);return svg;}
function metadata(svg,h){svg.setAttribute('viewBox',`0 0 1100 ${h-60}`);svg.firstElementChild.setAttribute('height',h-60);}

function primitiveForNode(id){if(!id)return null;if(nodeById[id]?.primitiveId)return nodeById[id].primitiveId;for(const part of String(id).split('~'))if(nodeById[part]?.primitiveId)return nodeById[part].primitiveId;return null;}
function bind(n,tip,related){tip=localize(tip);n.dataset.tip=tip;n.addEventListener('pointerenter',()=>{const box=n.closest('.poster');box.classList.add('is-hovering');box.querySelectorAll('.flow').forEach(p=>p.classList.toggle('highlight',related?related(p):p===n));tooltip.textContent=tip;tooltip.style.opacity=1;});n.addEventListener('pointermove',e=>{tooltip.style.left=Math.min(e.clientX+15,innerWidth-310)+'px';tooltip.style.top=Math.max(8,Math.min(e.clientY+15,innerHeight-tooltip.offsetHeight-12))+'px';});n.addEventListener('pointerleave',()=>{n.closest('.poster').classList.remove('is-hovering');tooltip.style.opacity=0;});
 const primitiveId=primitiveForNode(n.dataset.nodeId)||primitiveForNode(n.dataset.source)||primitiveForNode(n.dataset.target);if(primitiveId){n.classList.add('selectable');n.setAttribute('tabindex','0');n.setAttribute('role','button');n.setAttribute('aria-label',`Inspect ${primitiveId}`);const select=()=>window.dispatchEvent(new CustomEvent('flow-select',{detail:primitiveId}));n.addEventListener('click',select);n.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select();}});}}
function ribbon(svg,a,b,width,fill,opacity=.5,info='',endWidth=width){const x1=a.x,y1=a.y,x2=b.x,y2=b.y,dx=(x2-x1)*.48;const d=`M${x1},${y1} C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2} L${x2},${y2+endWidth} C${x2-dx},${y2+endWidth} ${x1+dx},${y1+width} ${x1},${y1+width}Z`;const n=el('path',{d,fill,opacity,class:'flow'},svg);if(info)bind(n,info);return n;}
function aggregate(records,keys){const maps=keys.map(()=>new Map()),edgeMaps=keys.slice(1).map(()=>new Map());for(const r of records){const ids=keys.map(fn=>fn(r.path));ids.forEach((id,i)=>maps[i].set(id,(maps[i].get(id)||0)+r.value));for(let i=0;i<ids.length-1;i++){const k=ids[i]+'|'+ids[i+1];edgeMaps[i].set(k,(edgeMaps[i].get(k)||0)+r.value);}}return{columns:maps.map(m=>[...m].map(([id,value])=>({id,value}))),edges:edgeMaps.flatMap((m,stage)=>[...m].map(([key,value])=>({source:key.split('|')[0],target:key.split('|')[1],value,stage})))};}
function label(id){return id.includes('~')?id.split('~').map(k=>names[k]).join(' · '):names[id];}
function layout(g,xs,top,height,gap,sort=false){const total=g.columns[0].reduce((s,n)=>s+n.value,0);const scale=Math.min(...g.columns.map(c=>(height-gap*(c.length-1))/total));g.columns.forEach((col,i)=>{if(sort){const rankKey=col.map(n=>n.id).sort().join('|');if(!fixedRanks.has(rankKey))fixedRanks.set(rankKey,Object.fromEntries([...col].sort((a,b)=>b.value-a.value).map((n,j)=>[n.id,j])));const ranks=fixedRanks.get(rankKey);col.sort((a,b)=>ranks[a.id]-ranks[b.id]);}const used=total*scale+(col.length-1)*gap;let y=top+(height-used)/2;col.forEach(n=>{n.x=xs[i];n.y=y;n.h=n.value*scale;n.col=i;n.order=col.indexOf(n);y+=n.h+gap;});});g.scale=scale;return g;}
function renderGraph(svg,g,{nodeFill,flowFill,nodeWidth=6,opacity=.5,labels=true,gradient=false}={}){const defs=el('defs',{},svg);const layer=el('g',{},svg);const maps=g.columns.map(c=>Object.fromEntries(c.map(n=>[n.id,n])));for(let stage=0;stage<g.columns.length-1;stage++){const outs={},ins={};g.columns[stage].forEach(n=>outs[n.id]=n.y);g.columns[stage+1].forEach(n=>ins[n.id]=n.y);const edges=g.edges.filter(e=>e.stage===stage).sort((a,b)=>maps[stage][a.source].order-maps[stage][b.source].order||maps[stage+1][a.target].order-maps[stage+1][b.target].order);const targetOffsets={};for(const target of g.columns[stage+1]){let y=target.y;for(const e of edges.filter(e=>e.target===target.id)){targetOffsets[e.source+'|'+e.target]=y;y+=e.value*g.scale;}}
for(const e of edges){const a=maps[stage][e.source],b=maps[stage+1][e.target];let fill=flowFill(a,b,e);if(gradient){const id='gr-'+svg.parentNode.id+'-'+stage+'-'+a.order+'-'+b.order;const grad=el('linearGradient',{id,x1:0,x2:1,y1:0,y2:0},defs);el('stop',{offset:0,'stop-color':nodeFill(a)},grad);el('stop',{offset:1,'stop-color':nodeFill(b)},grad);fill=`url(#${id})`;}
const p=ribbon(layer,{x:a.x+nodeWidth,y:outs[a.id]},{x:b.x,y:targetOffsets[e.source+'|'+e.target]},e.value*g.scale,fill,opacity,`${label(a.id)} → ${label(b.id)}\n${num(e.value)} 笔 · 占当月 ${(e.value/currentTotal()*100).toFixed(1)}%`);p.dataset.source=a.id;p.dataset.target=b.id;outs[a.id]+=e.value*g.scale;}}
for(const col of g.columns)for(const n of col){const rect=el('rect',{x:n.x,y:n.y,width:nodeWidth,height:Math.max(n.h,.7),fill:nodeFill(n),class:'node','data-node-id':n.id},svg);bind(rect,`${label(n.id)}\n${num(n.value)} 笔`,p=>p.dataset.source===n.id||p.dataset.target===n.id);if(labels)text(svg,n.x,n.y-7,label(n.id),10,'#43473f');}}
function currentTotal(){return dataset.frames.filter(f=>f.id<=month).reduce((sum,f)=>sum+f.total,0);}
function study1(records){const svg=base('chart1',1060,'#fff');text(svg,1045,25,month.replace('-',' / '),15,'#87977a',{'text-anchor':'end'});
const g=aggregate(records,[p=>p[0],p=>p[1]+'~'+p[2],p=>p[4]]);

const ky=1.13,center={x:-125,y:494},innerRadius=300,outerRadius=605,turnRadius=800,targetRadius=1050;
const point=(r,a)=>({x:center.x+r*Math.cos(a),y:center.y+ky*r*Math.sin(a)});
const xy=p=>`${p.x},${p.y}`;
function arcBand(r0,r1,a0,a1){return `M${xy(point(r0,a0))} A${r0},${ky*r0} 0 0 1 ${xy(point(r0,a1))} L${xy(point(r1,a1))} A${r1},${ky*r1} 0 0 0 ${xy(point(r1,a0))} Z`;}
const scale=250/currentTotal();
function placeArc(nodes,r,width,span,flowScale=scale){const gap=(span-currentTotal()*flowScale/r)/(nodes.length-1);let a=-span/2;nodes.forEach((n,i)=>{n.order=i;n.r=r;n.width=width;n.a0=a;n.a1=a+n.value*flowScale/r;a=n.a1+gap;});}
placeArc(g.columns[0],innerRadius,8,1.02);
placeArc(g.columns[1],outerRadius,15,1.10);
const targetScale=440/currentTotal();
placeArc(g.columns[2],targetRadius,7,.58,targetScale);
const cat=Object.fromEntries(dataset.nodes.filter(n=>n.stage===1).map(n=>[n.id,colorForId(n.id)]));
const channel=Object.fromEntries(g.columns[0].map(n=>[n.id,colorForId(n.id)]));
const layers=el('g',{},svg),chips=el('g',{},svg);
for(let stage=0;stage<2;stage++){
 const sources=Object.fromEntries(g.columns[stage].map(n=>[n.id,n]));
 const targets=Object.fromEntries(g.columns[stage+1].map(n=>[n.id,n]));
 const outgoing=Object.fromEntries(g.columns[stage].map(n=>[n.id,0]));
 const incoming=Object.fromEntries(g.columns[stage+1].map(n=>[n.id,0]));
 const edges=g.edges.filter(e=>e.stage===stage).sort((a,b)=>sources[a.source].order-sources[b.source].order||targets[a.target].order-targets[b.target].order);
 for(const e of edges){
  const a=sources[e.source],b=targets[e.target],r=a.r+a.width;
  const a0=a.a0+outgoing[a.id]*scale/a.r,a1=a0+e.value*scale/a.r;
  const p0=point(r,a0),p1=point(r,a1);
  let q0,q1,endCap,control0,control1,gate0,gate1;
  const handle=stage===0?125:160;
  const c0={x:p0.x+handle*Math.cos(a0),y:p0.y+ky*handle*Math.sin(a0)};
  const c1={x:p1.x+handle*Math.cos(a1),y:p1.y+ky*handle*Math.sin(a1)};
  if(stage===0){
   const b0=b.a0+incoming[b.id]*scale/b.r,b1=b0+e.value*scale/b.r;
   const br=b.r-15;q0=point(br,b0);q1=point(br,b1);
   control0={x:q0.x-handle*Math.cos(b0),y:q0.y-ky*handle*Math.sin(b0)};
   control1={x:q1.x-handle*Math.cos(b1),y:q1.y-ky*handle*Math.sin(b1)};
   endCap=`A${br},${ky*br} 0 0 1 ${xy(q1)}`;
   el('path',{d:arcBand(br,b.r-3,b0,b1),fill:channel[a.id]},chips);
  }else{
   const b0=b.a0+incoming[b.id]*targetScale/b.r,b1=b0+e.value*targetScale/b.r;
   q0=point(b.r,b0);q1=point(b.r,b1);

   const gate=p=>({x:center.x+Math.sqrt(turnRadius**2-((p.y-center.y)/ky)**2),y:p.y});
   gate0=gate(p0);gate1=gate(p1);
   c0.x=gate0.x+90;c0.y=gate0.y;c1.x=gate1.x+90;c1.y=gate1.y;
   control0={x:q0.x-95*Math.cos(b0),y:q0.y-ky*95*Math.sin(b0)};
   control1={x:q1.x-95*Math.cos(b1),y:q1.y-ky*95*Math.sin(b1)};
   endCap=`A${b.r},${ky*b.r} 0 0 1 ${xy(q1)}`;
  }
  const d=`M${xy(p0)} ${gate0?`L${xy(gate0)}`:''} C${xy(c0)} ${xy(control0)} ${xy(q0)} ${endCap} C${xy(control1)} ${xy(c1)} ${xy(gate1||p1)} ${gate1?`L${xy(p1)}`:''} A${r},${ky*r} 0 0 0 ${xy(p0)} Z`;
  const path=el('path',{d,fill:ribbonInk(palettes.arc.flows[colors.indexOf(stage===0?channel[a.id]:cat[a.id.split('~')[0]])]),opacity:ribbonOpacity,class:'flow'},layers);
  path.dataset.source=a.id;path.dataset.target=b.id;
  if(gate0){path.dataset.turnRadius=turnRadius;path.dataset.gateTop=xy(gate0);path.dataset.gateBottom=xy(gate1);}
  bind(path,`${label(a.id)} → ${label(b.id)}\n${num(e.value)} 笔 · 占当月 ${(e.value/currentTotal()*100).toFixed(1)}%`);
  outgoing[a.id]+=e.value;incoming[b.id]+=e.value;
 }
}
for(let col=0;col<2;col++)for(const n of g.columns[col]){
 const node=el('path',{d:arcBand(n.r,n.r+n.width,n.a0,n.a1),fill:col===0?channel[n.id]:cat[n.id.split('~')[0]],class:'node','data-node-id':n.id,'data-center-x':center.x,'data-center-y':center.y,'data-radius':n.r},svg);
 if(col===0)el('path',{d:arcBand(n.r+2.4,n.r+4.1,n.a0,n.a1),fill:'#fff','pointer-events':'none','data-detail':'double-arc-gap'},svg);
 bind(node,`${label(n.id)}\n${num(n.value)} 笔`,p=>p.dataset.source===n.id||p.dataset.target===n.id);
 const mid=(n.a0+n.a1)/2;
 if(col===0){const p=point(n.r-13,mid);text(svg,p.x-5,p.y-2,label(n.id),11,'#717e7d',{'text-anchor':'end'});text(svg,p.x-5,p.y+13,num(n.value),9,'#9ca4a0',{'text-anchor':'end'});}
 else{const p=point(n.r+n.width,n.a0);text(svg,p.x+8,p.y-5,label(n.id),8.8,'#6e786e');}
}
g.columns[2].forEach(n=>{const node=el('path',{d:arcBand(n.r,n.r+n.width,n.a0,n.a1),fill:colorForId(n.id),class:'node','data-node-id':n.id,'data-center-x':center.x,'data-center-y':center.y,'data-radius':n.r},svg);el('path',{d:arcBand(n.r+2.4,n.r+4.1,n.a0,n.a1),fill:'#fff','pointer-events':'none','data-detail':'double-arc-gap'},svg);bind(node,`${label(n.id)}\n${num(n.value)} 笔`,p=>p.dataset.target===n.id);const p=point(n.r+n.width+13,(n.a0+n.a1)/2);text(svg,p.x,p.y,label(n.id),12,'#6c7766');text(svg,p.x,p.y+17,num(n.value),10,'#929a8c');});
g.columns[0].forEach((n,i)=>{const x=100+i*200,c=colorForId(n.id);el('rect',{x,y:875,width:17,height:5,fill:c},svg);text(svg,x+25,881,names[n.id],9,'#83907c');});metadata(svg,1060,currentTotal(),copy.text1);}
function study2(){const activeFrames=dataset.frames.filter(f=>f.id<=month);const cumulativeTotal=activeFrames.reduce((sum,f)=>sum+f.total,0);const svg=base('chart2',1150,'#fff');text(svg,850,20,`${activeFrames[0].label} – ${dataset.frames.find(f=>f.id===month).label} · cumulative`,11,'#666d74');text(svg,850,48,num(cumulativeTotal),25,'#363c43',{});text(svg,850,68,copy.text2,10,'#878c93');
const ids=dataset.nodes.filter(n=>n.stage===0).map(n=>n.id);const palette=palettes.time.nodes;const scale=(940-24*(activeFrames.length-1))/cumulativeTotal;const sideScale=scale*.55;const annual=Object.fromEntries(ids.map(id=>[id,activeFrames.reduce((sum,f)=>sum+f.nodes.find(n=>n.id===id).value,0)]));const positions={};const left=[0,1,2],right=[3,4];for(const group of [left,right]){const groupHeight=group.reduce((sum,i)=>sum+annual[ids[i]]*sideScale,0)+100;let y=545-groupHeight/2;for(const i of group){positions[ids[i]]={x:group===left?231:856,y,h:annual[ids[i]]*sideScale};y+=annual[ids[i]]*sideScale+50;}}
let y=75;const center=[];activeFrames.forEach((frame,i)=>{const h=frame.total*scale;let sy=y;const segs=ids.map((id,j)=>{const v=frame.nodes.find(n=>n.id===id).value;const s={id,y:sy,h:v*scale,v,color:palette[j]};sy+=s.h;return s;});center.push({frame,y,h,segs});y+=h+24;});const offsets=Object.fromEntries(ids.map(id=>[id,positions[id].y]));const layer=el('g',{},svg);for(const m of center)for(const s of m.segs){if(!s.v)continue;const i=ids.indexOf(s.id),p=positions[s.id];const a=i<3?{x:p.x+7,y:offsets[s.id]}:{x:555,y:s.y};const b=i<3?{x:543,y:s.y}:{x:p.x,y:offsets[s.id]};const path=ribbon(layer,a,b,i<3?s.v*sideScale:s.h,ribbonInk(palettes.time.flows[i]),ribbonOpacity,`${m.frame.label} · ${names[s.id]}\n${num(s.v)} 笔 · 当月占比 ${(s.v/m.frame.total*100).toFixed(1)}%`,i<3?s.h:s.v*sideScale);path.dataset.source=s.id;offsets[s.id]+=s.v*sideScale;}
for(const m of center){for(const s of m.segs)el('rect',{x:544,y:s.y,width:10,height:Math.max(.5,s.h-.5),fill:s.color},svg);const selected=m.frame.id===month;if(selected){el('rect',{x:539,y:m.y-3,width:20,height:m.h+6,fill:'none',stroke:'#555555','stroke-width':1.3},svg);}text(svg,578,m.y+Math.min(14,m.h/2),m.frame.label,10,selected?'#283c34':'#797f86',{'font-weight':selected?700:400});text(svg,578,m.y+Math.min(14,m.h/2)+14,`Σ ${num(m.frame.total)}`,8,'#949aa1');}
ids.forEach((id,i)=>{const p=positions[id];const r=el('rect',{x:p.x,y:p.y,width:7,height:p.h,fill:palette[i],class:'node'},svg);el('rect',{x:i<3?p.x-3:p.x+7,y:p.y+p.h*.58,width:3,height:p.h*.42,fill:'#262626','pointer-events':'none','data-detail':'terminal-accent'},svg);bind(r,`${names[id]} · cumulative through ${dataset.frames.find(f=>f.id===month).label}\nΣ ${num(annual[id])} relationship weight`,n=>n.dataset.source===id);const tx=i<3?p.x-16:p.x+22;const anchor=i<3?'end':'start';text(svg,tx,p.y+p.h/2-6,names[id],14,'#40434b',{'text-anchor':anchor,'font-weight':600});text(svg,tx,p.y+p.h/2+14,num(annual[id]),12,palette[i],{'text-anchor':anchor});text(svg,tx,p.y+p.h/2+30,copy.text3,9,'#8c9096',{'text-anchor':anchor});});metadata(svg,1150,cumulativeTotal,`${activeFrames[0].label} – ${dataset.frames.find(f=>f.id===month).label} · cumulative origin categories`);}
function study3(records){const svg=base('chart3',1160,'#fff');text(svg,48,56,copy.text4,29,'#424b46',{});text(svg,49,83,copy.text5,10,'#929285',{'letter-spacing':1.6});text(svg,1050,56,`${month.replace('-',' / ')} · Σ ${num(currentTotal())} weight`,15,'#747e70',{'text-anchor':'end'});const g=aggregate(records,[p=>p[0],p=>p[1],p=>p[2],p=>p[4]]);const atlasGap=Math.max(5,Math.min(46.5,600/Math.max(...g.columns.map(c=>c.length))));layout(g,[75,365,660,976],134,822,atlasGap,true);renderGraph(svg,g,{nodeFill:n=>colors[atlasPaletteIndex(n)],flowFill:(a,b,e)=>ribbonInk(sharedPalette.flows[atlasPaletteIndex(e.stage===2?b:a)]),gradient:false,opacity:ribbonOpacity,nodeWidth:5,labels:false});g.columns.forEach((col,i)=>{text(svg,[75,365,660,976][i],104,[copy.text6,copy.text7,copy.text8,copy.text9][i],10,'#868a7a',{'text-anchor':i===3?'end':'start'});col.forEach(n=>{el('rect',{x:n.x+1.5,y:n.y,width:2,height:n.h,fill:colors[atlasPaletteIndex(n)]},svg);text(svg,n.x+(i===3?-7:0),n.y-8,label(n.id),11,'#485048',{'text-anchor':i===3?'end':'start'});text(svg,n.x+(i===3?-8:11),n.y+15,`${(n.value/currentTotal()*100).toFixed(1)}%`,9,'#57645a',{'text-anchor':i===3?'end':'start'});});});text(svg,49,1065,copy.text10,11,'#7f8876');text(svg,1050,1065,copy.text11,10,'#8b907f',{'text-anchor':'end'});metadata(svg,1160,currentTotal(),copy.text12);}
function study4(records){const svg=base('chart4',1080,'#fff');text(svg,202,35,copy.text13,11,'#51594f',{'text-anchor':'end','font-weight':700});text(svg,842,35,copy.text14,11,'#51594f',{'font-weight':700});text(svg,550,35,`${num(currentTotal())} relationship weight`,11,'#91998e',{'text-anchor':'middle'});
const g=aggregate(records,[p=>p[0],p=>p[1]+'~'+p[2]]);layout(g,[230,817],69,886.5,15,true);g.columns.forEach(col=>{const gap=(886.5-currentTotal()*g.scale)/(col.length-1);let y=69;col.forEach(n=>{n.y=y;y+=n.h+gap;});});const palette=palettes.banks.nodes;const color=Object.fromEntries(g.columns[0].map(n=>[n.id,palette[channelPaletteIndex[n.id]]]));renderGraph(svg,g,{nodeFill:n=>n.col===0?color[n.id]:colors[categoryPaletteIndex[n.id.split('~')[0]]],flowFill:a=>ribbonInk(palettes.banks.flows[channelPaletteIndex[a.id]]),nodeWidth:7,opacity:ribbonOpacity,labels:false});g.columns[0].forEach(n=>{text(svg,n.x-15,n.y+n.h/2-4,label(n.id),13,'#4b534b',{'text-anchor':'end','font-weight':600});text(svg,n.x-15,n.y+n.h/2+14,num(n.value),11,'#92998f',{'text-anchor':'end'});});g.columns[1].forEach(n=>{text(svg,n.x+20,n.y+n.h/2+3,label(n.id),9.4,'#535c51');text(svg,1050,n.y+n.h/2+3,num(n.value),9,'#92998d',{'text-anchor':'end'});});metadata(svg,1080,currentTotal(),copy.text15);}
function studyRadial(records){
 const svg=base('chart5',1060,'#fff');
 const g=aggregate(records,[p=>p[0]+'~'+p[1],p=>p[1]+'~'+p[2]]);
 const sweepOrder=g.columns[0].map((_,i)=>i);g.columns[0].sort((a,b)=>sweepOrder.indexOf(channelPaletteIndex[a.id.split('~')[0]])-sweepOrder.indexOf(channelPaletteIndex[b.id.split('~')[0]]));
 const cx=530,cy=495,r=330;
 const pt=(a,rad=r)=>({x:cx+Math.cos(a)*rad,y:cy+Math.sin(a)*rad});
 const xy=p=>`${p.x},${p.y}`;

 const spans=[125,140].map(d=>d*Math.PI/180),minSlot=.035,minGap=.018;
 const capacities=g.columns.map((col,j)=>{let lo=0,hi=spans[j]*r/currentTotal();for(let i=0;i<48;i++){const mid=(lo+hi)/2;const used=col.reduce((sum,n)=>sum+Math.max(minSlot,n.value*mid/r),0)+minGap*(col.length-1);if(used>spans[j])hi=mid;else lo=mid;}return lo;});
 const scale=Math.min(...capacities);
 const byId=g.columns.map(col=>Object.fromEntries(col.map(n=>[n.id,n])));
 g.columns.forEach((col,j)=>{const slots=col.map(n=>Math.max(minSlot,n.value*scale/r));const gap=(spans[j]-slots.reduce((a,b)=>a+b,0))/(col.length-1);let angle=(j===0?-207:-2)*Math.PI/180;col.forEach((n,i)=>{n.angle=angle+slots[i]/2;n.start=n.angle-n.value*scale/r/2;n.end=n.angle+n.value*scale/r/2;n.offset=0;angle+=slots[i]+gap;});});
 const layer=el('g',{},svg);
 const arc=(rad,a,b)=>`A${rad},${rad} 0 0 1 ${xy(pt(b,rad))}`;
 for(const e of g.edges){
  const a=byId[0][e.source],b=byId[1][e.target];
  const a0=a.start+a.offset*scale/r,a1=a0+e.value*scale/r,b0=b.start+b.offset*scale/r,b1=b0+e.value*scale/r;
  const p0=pt(a0),p1=pt(a1),q0=pt(b0),q1=pt(b1);
  const d=`M${xy(p0)} C${xy(pt(a0,r*.32))} ${xy(pt(b1,r*.32))} ${xy(q1)} A${r},${r} 0 0 0 ${xy(q0)} C${xy(pt(b0,r*.32))} ${xy(pt(a1,r*.32))} ${xy(p1)} A${r},${r} 0 0 0 ${xy(p0)} Z`;
  const k=channelPaletteIndex[e.source.split('~')[0]];
  const path=el('path',{d,fill:ribbonInk(sharedPalette.flows[k]),opacity:ribbonOpacity,class:'flow'},layer);
  path.dataset.source=a.id;path.dataset.target=b.id;
  bind(path,`${label(a.id)} → ${label(b.id)}\n${num(e.value)} 笔 · ${(e.value/currentTotal()*100).toFixed(1)}%`);
  a.offset+=e.value;b.offset+=e.value;
 }
 g.columns.forEach((col,j)=>col.forEach(n=>{
  const d=`M${xy(pt(n.start))} ${arc(r,n.start,n.end)} L${xy(pt(n.end,r+3))} A${r+3},${r+3} 0 0 0 ${xy(pt(n.start,r+3))} Z`;
  const k=j===0?channelPaletteIndex[n.id.split('~')[0]]:categoryPaletteIndex[n.id.split('~')[0]];
  const node=el('path',{d,fill:colors[k%colors.length],class:'node','data-node-id':n.id},svg);bind(node,`${label(n.id)}\n${num(n.value)} 笔`,p=>p.dataset.source===n.id||p.dataset.target===n.id);
  const p=pt(n.angle,r+13),degrees=n.angle*180/Math.PI,left=Math.cos(n.angle)<0;
  text(svg,p.x,p.y,label(n.id),10,'#777777',{'text-anchor':left?'end':'start','dominant-baseline':'middle',transform:`rotate(${degrees+(left?180:0)},${p.x},${p.y})`});
 }));
 text(svg,735,247,copy.text16,18,'#555555');text(svg,735,270,`${month.replace('-',' / ')} · ${num(currentTotal())} 笔`,11,'#888888');
 dataset.nodes.filter(n=>n.stage===0).forEach((n,i)=>{const x=735+i%2*100,y=297+Math.floor(i/2)*22;el('rect',{x,y:y-7,width:15,height:3,fill:colors[i]},svg);text(svg,x+22,y,n.name,10,'#777777');});
 metadata(svg,1060,currentTotal(),copy.text17);
}

const chartMonths=Array(5).fill(dataset.frames.length);
const renderers=[study1,study2,study3,study4,studyRadial];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let theme;try{theme=localStorage.getItem('flow-theme');}catch{}
if(!['light','dark'].includes(theme))theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
function applyTheme(svg){
 if(theme!=='dark')return;
 svg.querySelectorAll('text').forEach(n=>n.setAttribute('fill','#c8cbd1'));
 svg.querySelectorAll('line').forEach(n=>n.setAttribute('stroke','#454952'));
 svg.querySelectorAll('[fill]').forEach(n=>{if(['#fff','#ffffff'].includes(n.getAttribute('fill').toLowerCase()))n.setAttribute('fill','#171a20');});
 svg.querySelectorAll('.flow').forEach(n=>{n.setAttribute('opacity','.87');});
}
const animations=new Map();
function shapes(svg){
 const counts=new Map(),map=new Map();if(!svg)return map;
 svg.querySelectorAll('path,rect,text,line').forEach(n=>{
  let key=n.tagName;
  if(n.classList.contains('flow'))key+=':flow:'+n.dataset.source+':'+(n.dataset.target||'');
  else if(n.classList.contains('node'))key+=':node:'+(n.dataset.tip||'').split('\n')[0];
  else if(n.tagName==='text')key+=':text:'+n.textContent.replace(/[\d,.]+/g,'#');
  else key+=':other';
  const count=counts.get(key)||0;counts.set(key,count+1);map.set(key+':'+count,n);
 });return map;
}
const numberPattern=/-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
function interpolateAttribute(from,to){
 if(from===null||from===to)return null;
 if(from.replace(numberPattern,'#')!==to.replace(numberPattern,'#'))return null;
 const a=from.match(numberPattern)?.map(Number),b=to.match(numberPattern)?.map(Number);
 if(!a||a.length!==b.length)return null;
 return t=>{let i=0;return to.replace(numberPattern,()=>String(a[i]+(b[i]-a[i++])*t));};
}
function morph(index,old,svg){
 const previous=shapes(old),changes=[],arrivals=[];
 for(const [key,n] of shapes(svg)){
  const prev=previous.get(key);
  if(!prev){arrivals.push([n,n.getAttribute('opacity')||'1']);n.setAttribute('opacity','0');continue;}
  for(const attr of ['d','x','y','x1','y1','x2','y2','width','height','transform']){
   const end=n.getAttribute(attr);if(end===null)continue;
   const mix=interpolateAttribute(prev.getAttribute(attr),end);if(mix){changes.push({n,attr,end,mix});n.setAttribute(attr,mix(0));}
  }
 }
 svg.dataset.transitioning='true';const start=performance.now();
 const finish=()=>{delete svg.dataset.transitioning;changes.forEach(c=>c.n.setAttribute(c.attr,c.end));arrivals.forEach(([n,o])=>n.setAttribute('opacity',o));};
 const entry={frame:0,finish};animations.set(index,entry);
 function tick(now){const t=Math.min(1,(now-start)/280),ease=1-(1-t)**3;changes.forEach(c=>c.n.setAttribute(c.attr,c.mix(ease)));arrivals.forEach(([n,o])=>n.setAttribute('opacity',String(Number(o)*ease)));if(t<1)entry.frame=requestAnimationFrame(tick);else{finish();animations.delete(index);}}
 entry.frame=requestAnimationFrame(tick);
}
function renderChart(index,animate=false){
 const running=animations.get(index);if(running){cancelAnimationFrame(running.frame);animations.delete(index);}
 month=dataset.frames[chartMonths[index]-1].id;
 tooltip.style.opacity=0;
 const box=document.getElementById(`chart${index+1}`),old=box.querySelector('svg');box.classList.remove('is-hovering');
 renderers[index](paths.filter(r=>r.period<=month));
 const svg=box.querySelector('svg');applyTheme(svg);
 if(animate&&old&&!reducedMotion.matches)morph(index,old,svg);
}
let activeChart=0;
const chartTabs=[...document.querySelectorAll('[data-study]')];
function renderCurrent(animate=false){renderChart(activeChart,animate);}
function selectChart(tab){
 const next=Number(tab.dataset.study)-1;
 if(next===activeChart)return;
 closeMenus();tooltip.style.opacity=0;
 const moving=animations.get(activeChart);
 if(moving){cancelAnimationFrame(moving.frame);moving.finish();animations.delete(activeChart);}
 activeChart=next;window.dispatchEvent(new CustomEvent('flow-view',{detail:chartTabs.indexOf(tab)}));
 renderCurrent();
}
chartTabs.forEach((tab,index)=>{
 tab.addEventListener('click',()=>selectChart(tab));
 tab.addEventListener('keydown',event=>{
  let next;
  if(event.key==='ArrowRight')next=(index+1)%chartTabs.length;
  else if(event.key==='ArrowLeft')next=(index-1+chartTabs.length)%chartTabs.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=chartTabs.length-1;
  else return;
  event.preventDefault();chartTabs[next].focus();selectChart(chartTabs[next]);
 });
});
const controls=document.querySelector('.global-controls'),switcher=document.querySelector('.chart-switcher');
const pageSize=new ResizeObserver(()=>{
 document.documentElement.style.setProperty('--controls-height',`${controls.getBoundingClientRect().height}px`);
 document.documentElement.style.setProperty('--switcher-height',`${switcher.getBoundingClientRect().height}px`);
});
pageSize.observe(controls);pageSize.observe(switcher);
const slider=document.getElementById('global-month');
function updateMonthLabel(){const value=Number(slider.value),frame=dataset.frames[value-1],cumulative=dataset.frames.filter(f=>f.id<=frame.id).reduce((sum,f)=>sum+f.total,0),count=dataset.frames.filter(f=>f.id<=frame.id).reduce((sum,f)=>sum+f.count,0);slider.style.setProperty('--progress',`${(value-1)/Math.max(1,dataset.frames.length-1)*100}%`);slider.setAttribute('aria-valuetext',`Cumulative registry snapshot ${frame.label}`);document.getElementById('global-value').textContent=`${frame.label} · ${count} links · Σ ${num(cumulative)}`;document.querySelectorAll('.ticks span').forEach((n,i)=>n.classList.toggle('selected',i+1===value));window.dispatchEvent(new CustomEvent('flow-period',{detail:frame.id}));}
let pending=false;
slider.addEventListener('input',()=>{chartMonths.fill(Number(slider.value));updateMonthLabel();if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;renderCurrent(true);});}});
function updateThemeUI(){document.documentElement.dataset.theme=theme;const button=document.getElementById('theme-toggle');button.setAttribute('aria-label',localize(theme==='dark'?copy.text18:copy.text19));button.title=button.getAttribute('aria-label');button.querySelector('span').textContent=localize(theme==='dark'?copy.text20:copy.text21);}
document.getElementById('theme-toggle').addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';try{localStorage.setItem('flow-theme',theme);}catch{}updateThemeUI();renderCurrent();});
updateThemeUI();updateMonthLabel();renderCurrent();
function closeMenus(){document.querySelectorAll('.export-menu').forEach(n=>n.hidden=true);document.querySelectorAll('.download-toggle').forEach(n=>n.setAttribute('aria-expanded','false'));}
document.querySelectorAll('.download-toggle').forEach(button=>button.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')!=='true';closeMenus();button.setAttribute('aria-expanded',String(open));document.getElementById(button.getAttribute('aria-controls')).hidden=!open;}));
document.addEventListener('click',e=>{if(!e.target.closest('.export-control'))closeMenus();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const b=document.querySelector('.download-toggle[aria-expanded="true"]');closeMenus();b?.focus();}});
function saveBlob(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
let statusTimer;
function status(message){clearTimeout(statusTimer);document.getElementById('export-status').textContent=localize(message);statusTimer=setTimeout(()=>document.getElementById('export-status').textContent='',4000);}
async function exportChart(index,format){
 const moving=animations.get(index-1);if(moving){cancelAnimationFrame(moving.frame);moving.finish();animations.delete(index-1);}
 await document.fonts.ready;
 const source=document.querySelector(`#chart${index} > svg`),svg=source.cloneNode(true);
 const fontStyle=el('style',{},svg);fontStyle.textContent=window.FLOW_FONT_CSS;
 const view=source.viewBox.baseVal;
 svg.setAttribute('width',view.width);svg.setAttribute('height',view.height);
 svg.querySelectorAll('.highlight').forEach(n=>n.classList.remove('highlight'));
 const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
 const filename=`primitive-flow-${index}-${month}.${format}`;
 if(format==='svg'){saveBlob(blob,filename);return;}
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error(copy.text22));img.src=url;});
  const canvas=document.createElement('canvas');canvas.width=view.width*2;canvas.height=view.height*2;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const result=await new Promise(resolve=>canvas.toBlob(resolve,format==='jpg'?'image/jpeg':'image/png',.95));
  if(!result)throw new Error(copy.text23);saveBlob(result,filename);
 }finally{URL.revokeObjectURL(url);}
}
document.querySelectorAll('[data-format]').forEach(b=>b.addEventListener('click',async()=>{closeMenus();try{await exportChart(Number(b.dataset.chart),b.dataset.format);}catch(error){console.error(error);status(copy.text24);}}));
}
