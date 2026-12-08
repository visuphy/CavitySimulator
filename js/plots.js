import{analyze,caustic,catalog,setParameter,scan}from"./physics.js";
import{entranceEdge,exitEdge,extent,isMirror}from"./model.js";

const COLORS={blue:"#2764e7",orange:"#e36b2c",grid:"#e8eef6",text:"#51627a"};
const CONFIG={responsive:true,displaylogo:false,scrollZoom:true,modeBarButtonsToRemove:["lasso2d","select2d"],toImageButtonOptions:{format:"png",scale:2}};

function baseLayout(height=290){return{
  autosize:true,height,margin:{l:62,r:18,t:30,b:52},paper_bgcolor:"rgba(0,0,0,0)",plot_bgcolor:"#fbfdff",
  font:{family:'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',size:12,color:COLORS.text},
  hoverlabel:{bgcolor:"#ffffff",bordercolor:"#cbd6e5",font:{color:"#15243a"}},
  legend:{orientation:"h",x:0,y:1.13,bgcolor:"rgba(255,255,255,.75)"},hovermode:"closest"
}}
function axis(title){return{title:{text:title,standoff:10},gridcolor:COLORS.grid,zerolinecolor:"#c9d3e1",linecolor:"#9aa8b9",ticks:"outside",tickcolor:"#9aa8b9",automargin:true}}
function plot(host,data,layout){
  const Plotly=window.Plotly;
  if(!Plotly){showMessage(host,"Plotly could not be loaded. Check the network connection and reload the page.");return}
  host.classList.remove("plot-message");
  const method=host.classList.contains("js-plotly-plot")?"react":"newPlot";
  Plotly[method](host,data,layout,CONFIG)
}
function showMessage(host,message){
  if(window.Plotly&&host.classList.contains("js-plotly-plot"))window.Plotly.purge(host);
  host.className=(host.id==="caustic"?"plotly-host ":"plot-host ")+"plot-message";host.textContent=message
}
function restoreHost(host){if(host.classList.contains("plot-message")){host.textContent="";host.classList.remove("plot-message")}}
function downloadCsv(filename,{headers,rows}){const csv=[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n"),blob=new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url)}
function csvCell(value){if(value===null||value===undefined||typeof value==="number"&&!Number.isFinite(value))return"";const text=typeof value==="number"?Number(value.toPrecision(12)).toString():String(value);return/[",\r\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text}
function csvHeader(label,unit){return unit?`${label} (${unit})`:label}

export function initCaustic(){
  const host=document.querySelector("#caustic"),metrics=document.querySelector("#beamMetrics"),pointsInput=document.querySelector("#causticPoints"),exportBtn=document.querySelector("#causticCsvBtn");let latest=null,latestCsv=null;
  pointsInput.onchange=()=>{pointsInput.value=causticPointCount(pointsInput.value);if(latest)render(latest.m,latest.a)};
  exportBtn.onclick=()=>{if(latestCsv)downloadCsv("cavity-simulator-beam-caustic.csv",latestCsv)};
  function render(m,a){
    latest={m,a};const requestedPoints=causticPointCount(pointsInput.value);
    metrics.innerHTML="";
    if(!a.ok){
      latestCsv=null;exportBtn.disabled=true;
      plot(host,[],{...baseLayout(298),margin:{l:20,r:20,t:20,b:20},xaxis:{visible:false},yaxis:{visible:false},annotations:[{text:a.message,x:.5,y:.5,xref:"paper",yref:"paper",showarrow:false,font:{size:13,color:COLORS.text}}],uirevision:"caustic"});return
    }
    const tangential=caustic(m,"T",requestedPoints,a),sagittal=caustic(m,"S",requestedPoints,a),z0=a.left.z*1000,z1=a.right.z*1000;
    const beams=[{key:"T",beam:tangential,name:"Tangential",color:COLORS.blue},{key:"S",beam:sagittal,name:"Sagittal",color:COLORS.orange}],stableBeams=beams.filter(item=>item.beam.ok);
    if(!stableBeams.length){
      latestCsv=null;exportBtn.disabled=true;
      const message="Both tangential and sagittal planes are unstable — no confined Gaussian eigenmode.";plot(host,[],{...baseLayout(298),margin:{l:20,r:20,t:20,b:20},xaxis:{visible:false},yaxis:{visible:false},annotations:[{text:message,x:.5,y:.5,xref:"paper",yref:"paper",showarrow:false,font:{size:13,color:COLORS.text}}],uirevision:"caustic"});return
    }
    restoreHost(host);
    const rowCount=Math.max(tangential.ok?tangential.points.length:0,sagittal.ok?sagittal.points.length:0);latestCsv={headers:["position (mm)","w_t (µm)","w_s (µm)"],rows:Array.from({length:rowCount},(_,i)=>{const t=tangential.ok?tangential.points[i]:null,s=sagittal.ok?sagittal.points[i]:null,z=t?.z??s?.z;return[z===undefined?null:z*1000,t?.w===undefined?null:t.w*1e6,s?.w===undefined?null:s.w*1e6]})};exportBtn.disabled=false;
    const trace=(beam,name,color)=>({type:"scatter",mode:"lines",name,line:{color,width:2.5},x:beam.points.map(p=>p.z*1000),y:beam.points.map(p=>p.w*1e6),hovertemplate:`${name}<br>z: %{x:.3f} mm<br>w: %{y:.3f} µm<extra></extra>`});
    const mirrors=m.elements.filter(isMirror).sort((x,y)=>x.z-y.z),first=mirrors[0]?.id,last=mirrors[mirrors.length-1]?.id,shapes=[];
    for(const e of m.elements){
      if(exitEdge(e)*1000<z0||entranceEdge(e)*1000>z1)continue;const ex=extent(e)*1000;
      if(ex)shapes.push({type:"rect",xref:"x",yref:"paper",x0:entranceEdge(e)*1000,x1:exitEdge(e)*1000,y0:0,y1:1,fillcolor:"rgba(143,184,112,.16)",line:{width:0},layer:"below"});
      else{const fold=isMirror(e)&&e.id!==first&&e.id!==last;shapes.push({type:"line",xref:"x",yref:"paper",x0:e.z*1000,x1:e.z*1000,y0:0,y1:1,line:{color:fold?"#c58b32":isMirror(e)?"#9d5a65":"#aab5c5",width:isMirror(e)?1.5:1,dash:"dot"},layer:"below"})}
    }
    const layout={...baseLayout(298),margin:{l:66,r:18,t:31,b:55},xaxis:{...axis("Sequential optical-path position (mm)"),range:[z0,z1]},yaxis:{...axis("Beam radius w (µm)"),rangemode:"tozero"},shapes,uirevision:`caustic-${z0}-${z1}`,hovermode:"x unified"};
    plot(host,stableBeams.map(item=>trace(item.beam,item.name,item.color)),layout);
    const counts=stableBeams.map(item=>`${item.key}: ${item.beam.points.length}`).join(" / "),metricPill=[pill(`Pₜ ${a.T.P.toFixed(4)} · ${a.T.stable?"stable":"unstable"}`),pill(`Pₛ ${a.S.P.toFixed(4)} · ${a.S.stable?"stable":"unstable"}`),pill(`${counts} actual points`)];
    for(const item of stableBeams)metricPill.push(pill(`w₀,${item.key} ${(item.beam.min.w*1e6).toFixed(1)} µm @ ${(item.beam.min.z*1000).toFixed(1)} mm`));metrics.append(...metricPill)
  }
  return{render}
}
function causticPointCount(value){return Math.max(20,Math.min(5000,Math.round(Number(value)||260)))}
function pill(text){const e=document.createElement("span");e.className="pill";e.textContent=text;return e}

export function initStability(store){
  const grid=document.querySelector("#plots"),template=document.querySelector("#plotTemplate");let n=0,cards=[];document.querySelector("#addPlotBtn").onclick=()=>add();
  function add(){
    const node=template.content.firstElementChild.cloneNode(true),cfg={type:"1d",x:"",y:"",plane:"T",xmin:0,xmax:1,ymin:0,ymax:1,points:140,xpoints:58,ypoints:42};node.dataset.id=++n;grid.append(node);const exportBtn=node.querySelector(".csv-export"),card={node,cfg,csv:null,exportBtn};cards.push(card);
    exportBtn.onclick=()=>{if(card.csv)downloadCsv(`cavity-simulator-stability-${card.cfg.type}-${card.node.dataset.id}.csv`,card.csv)};
    node.querySelector(".remove").onclick=()=>{const host=node.querySelector(".plot-host");node.dispatchEvent(new CustomEvent("dockdestroy",{bubbles:true}));if(window.Plotly)window.Plotly.purge(host);cards=cards.filter(x=>x!==card);node.remove()};
    node.querySelectorAll("[data-k]").forEach(el=>{const update=()=>{const key=el.dataset.k;if(POINT_KEYS.has(key)){if(el.value==="")return;cfg[key]=pointCount(key,el.value);el.value=cfg[key]}else cfg[key]=RANGE_KEYS.has(key)?+el.value:el.value;visibility(card);draw(store.get(),card)};if(POINT_KEYS.has(el.dataset.k))el.onchange=update;else el.oninput=update});refresh(store.get(),card)
  }
  function visibility(card){const is2d=card.cfg.type==="2d";card.node.querySelectorAll(".yctl").forEach(e=>e.style.display=is2d?"grid":"none");card.node.querySelectorAll(".onedctl").forEach(e=>e.style.display=is2d?"none":"grid")}
  function refresh(m,card){
    const cat=catalog(m);
    for(const key of["x","y"]){const select=card.node.querySelector(`[data-k="${key}"]`),old=card.cfg[key];select.innerHTML="";cat.forEach(item=>{const option=document.createElement("option");option.value=item.key;option.textContent=item.label;select.append(option)});if(cat.some(item=>item.key===old))select.value=old;else if(cat.length){const item=fallbackScanParameter(cat,key,card.cfg.x);card.cfg[key]=item.key;select.value=item.key;const limits=range(item.value*item.scale);if(key==="x")[card.cfg.xmin,card.cfg.xmax]=limits;else[card.cfg.ymin,card.cfg.ymax]=limits}}
    for(const key of["type","plane","xmin","xmax","ymin","ymax","points","xpoints","ypoints"]){const el=card.node.querySelector(`[data-k="${key}"]`);if(el)el.value=card.cfg[key]}card.node.querySelector('[data-k="x"]').value=card.cfg.x;card.node.querySelector('[data-k="y"]').value=card.cfg.y;visibility(card);draw(m,card)
  }
  function draw(m,card){const host=card.node.querySelector(".plot-host"),note=card.node.querySelector(".plot-note"),cat=catalog(m),xm=cat.find(item=>item.key===card.cfg.x),ym=cat.find(item=>item.key===card.cfg.y);note.textContent="";if(!xm){setCardCsv(card,null);showMessage(host,"Add an element to define a scan parameter.");return}restoreHost(host);if(card.cfg.type==="1d")line(m,card,xm,host,note);else if(ym)heat(m,card,xm,ym,host,note);else setCardCsv(card,null)}
  add();return{render:m=>cards.forEach(card=>refresh(m,card))}
}
function fallbackScanParameter(cat,key,xKey){if(key==="x")return[...cat].reverse().find(item=>item.key.includes("::d::"))||cat[0];return cat.find(item=>item.key!==xKey&&item.label.includes("Radius of curvature"))||cat.find(item=>item.key!==xKey)||cat[0]}
function range(v){if(!Number.isFinite(v))return[0,1];if(Math.abs(v)<1e-12)return[-10,10];const d=Math.abs(v)*.25;return[clean(v-d),clean(v+d)]}
function clean(v){return Number(v.toPrecision(12))}
const RANGE_KEYS=new Set(["xmin","xmax","ymin","ymax"]),POINT_KEYS=new Set(["points","xpoints","ypoints"]);
function pointCount(key,value){const[min,max]=key==="points"?[10,2000]:[8,120];return Math.max(min,Math.min(max,Math.round(Number(value)||min)))}
function setCardCsv(card,csv){card.csv=csv;card.exportBtn.disabled=!csv?.rows?.length}

function line(m,card,xm,host,note){
  const count=pointCount("points",card.cfg.points),lo=Math.min(card.cfg.xmin,card.cfg.xmax),hi=Math.max(card.cfg.xmin,card.cfg.xmax),xs=[],pt=[],ps=[];let yAbs=1.2;
  for(let i=0;i<count;i++){const ui=lo+(hi-lo)*i/(count-1),value=ui/xm.scale,a=scan(m,card.cfg.x,value),t=a.ok?a.T.P:NaN,s=a.ok?a.S.P:NaN;xs.push(ui);pt.push(Number.isFinite(t)?t:null);ps.push(Number.isFinite(s)?s:null);if(Number.isFinite(t))yAbs=Math.max(yAbs,Math.min(5,Math.abs(t)*1.05));if(Number.isFinite(s))yAbs=Math.max(yAbs,Math.min(5,Math.abs(s)*1.05))}
  const curve=(name,color,y)=>({type:"scatter",mode:"lines",name,x:xs,y,line:{color,width:2.4},connectgaps:false,hovertemplate:`${name}<br>${xm.label}: %{x:.5g}${xm.unit?` ${xm.unit}`:""}<br>P: %{y:.6f}<extra></extra>`});
  const current=xm.value*xm.scale,shapes=[{type:"rect",xref:"x",yref:"y",x0:lo,x1:hi,y0:-1,y1:1,fillcolor:"rgba(82,174,111,.11)",line:{width:0},layer:"below"},{type:"line",xref:"x",yref:"y",x0:lo,x1:hi,y0:1,y1:1,line:{color:"#69a17c",dash:"dash",width:1}},{type:"line",xref:"x",yref:"y",x0:lo,x1:hi,y0:-1,y1:-1,line:{color:"#69a17c",dash:"dash",width:1}}];
  if(current>=lo&&current<=hi)shapes.push({type:"line",xref:"x",yref:"paper",x0:current,x1:current,y0:0,y1:1,line:{color:"#26374f",dash:"dot",width:1.2}});
  setCardCsv(card,{headers:[csvHeader(xm.label,xm.unit),"P_t","P_s"],rows:xs.map((x,i)=>[x,pt[i],ps[i]])});
  const layout={...baseLayout(288),xaxis:{...axis(`${xm.label}${xm.unit?` (${xm.unit})`:""}`),range:[lo,hi]},yaxis:{...axis("Stability parameter P"),range:[-yAbs,yAbs]},shapes,uirevision:`line-${card.node.dataset.id}-${card.cfg.x}-${lo}-${hi}`};
  plot(host,[curve("Tangential Pₜ",COLORS.blue,pt),curve("Sagittal Pₛ",COLORS.orange,ps)],layout);note.textContent=`${count} samples · green band: |P| < 1 · dotted vertical line: current value.`
}

function heat(m,card,xm,ym,host,note){
  const nx=pointCount("xpoints",card.cfg.xpoints),ny=pointCount("ypoints",card.cfg.ypoints),x0=Math.min(card.cfg.xmin,card.cfg.xmax),x1=Math.max(card.cfg.xmin,card.cfg.xmax),y0=Math.min(card.cfg.ymin,card.cfg.ymax),y1=Math.max(card.cfg.ymin,card.cfg.ymax),xs=Array.from({length:nx},(_,i)=>x0+(x1-x0)*i/(nx-1)),ys=Array.from({length:ny},(_,j)=>y0+(y1-y0)*j/(ny-1)),z=[],custom=[],csvRows=[];
  for(const yUI of ys){const row=[],labels=[];for(const xUI of xs){const copy=structuredClone(m);setParameter(copy,card.cfg.x,xUI/xm.scale);setParameter(copy,card.cfg.y,yUI/ym.scale);const a=analyze(copy),P=a.ok?a[card.cfg.plane].P:NaN,stable=Number.isFinite(P)&&Math.abs(P)<1;row.push(stable?P:2);labels.push(Number.isFinite(P)?P.toFixed(6):"invalid geometry");csvRows.push([xUI,yUI,Number.isFinite(P)?P:null,stable]);}z.push(row);custom.push(labels)}
  setCardCsv(card,{headers:[csvHeader(xm.label,xm.unit),csvHeader(ym.label,ym.unit),`P_${card.cfg.plane.toLowerCase()}`,"stable"],rows:csvRows});
  const data=[{type:"heatmap",x:xs,y:ys,z,customdata:custom,zmin:-1,zmax:2,colorscale:[[0,"#2b6ce6"],[1/3,"#f5f6f8"],[2/3,"#e35454"],[.667,"#303846"],[1,"#303846"]],zsmooth:false,colorbar:{title:{text:`P${card.cfg.plane==="T"?"ₜ":"ₛ"}`},tickvals:[-1,0,1,2],ticktext:["−1","0","+1","unstable"],thickness:12,len:.88},hovertemplate:`${xm.label}: %{x:.5g}${xm.unit?` ${xm.unit}`:""}<br>${ym.label}: %{y:.5g}${ym.unit?` ${ym.unit}`:""}<br>P: %{customdata}<extra></extra>`}];
  const currentX=xm.value*xm.scale,currentY=ym.value*ym.scale;if(currentX>=x0&&currentX<=x1&&currentY>=y0&&currentY<=y1)data.push({type:"scatter",mode:"markers",name:"Current",x:[currentX],y:[currentY],marker:{symbol:"diamond-open",size:11,color:"#15243a",line:{width:2}},hovertemplate:"Current setup<extra></extra>"});
  const layout={...baseLayout(288),margin:{l:62,r:78,t:30,b:54},showlegend:false,xaxis:{...axis(`${xm.label}${xm.unit?` (${xm.unit})`:""}`),range:[x0,x1]},yaxis:{...axis(`${ym.label}${ym.unit?` (${ym.unit})`:""}`),range:[y0,y1]},uirevision:`heat-${card.node.dataset.id}-${card.cfg.x}-${card.cfg.y}-${card.cfg.plane}-${x0}-${x1}-${y0}-${y1}`};
  plot(host,data,layout);note.textContent=`${card.cfg.plane} plane · ${nx} × ${ny} = ${nx*ny.toLocaleString()} samples · dark cells are unstable or invalid.`
}

