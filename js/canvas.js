import{centerPosition,distanceBetween,entranceEdge,exitEdge,extent,isMirror,selectionIds,setSelection,sorted}from"./model.js";
import{caustic}from"./physics.js";

const NS="http://www.w3.org/2000/svg",W=1200,H=400,L=78,R=1122,Y=196,EDGE=105,MIN_SPAN=.01,MAX_SPAN=1e6,DRAG_THRESHOLD=5;
const S=(tag,attrs={},text="")=>{const e=document.createElementNS(NS,tag);for(const[key,value]of Object.entries(attrs))e.setAttribute(key,value);e.textContent=text;return e};

export function initCanvas(store){
  const host=document.querySelector("#cavity"),warning=document.querySelector("#warning"),readout=document.querySelector("#canvasHoverReadout"),positionValue=readout.querySelector("[data-hover-position]"),wtValue=readout.querySelector("[data-hover-wt]"),wsValue=readout.querySelector("[data-hover-ws]"),minInput=document.querySelector("#canvasMin"),maxInput=document.querySelector("#canvasMax"),zoomIn=document.querySelector("#canvasZoomIn"),zoomOut=document.querySelector("#canvasZoomOut"),beamToggle=document.querySelector("#canvasBeamToggle");let drag=null,frame=0,beamVisible=true,hoverCurves={T:null,S:null};
  const span=m=>Math.max(MIN_SPAN,m.view.max-m.view.min);
  const xof=(m,z)=>L+(z-m.view.min)/span(m)*(R-L);
  const zof=(m,x)=>m.view.min+(clamp(x,L,R)-L)/(R-L)*span(m);
  const px=e=>{const p=host.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(host.getScreenCTM().inverse()).x};

  host.ondragover=e=>{e.preventDefault();host.classList.add("drag-over")};
  host.ondragleave=()=>host.classList.remove("drag-over");
  host.ondrop=e=>{
    e.preventDefault();host.classList.remove("drag-over");const type=e.dataTransfer.getData("application/x-cavity-simulator");if(!type)return;
    const x=px(e),side=edgeAt(x);if(side)store.update(m=>extendView(m,side,.09),{source:"canvas-drop-view"});store.add(type,zof(store.get(),x))
  };

  host.onpointerdown=e=>{
    if(e.button!==0)return;const optical=e.target.closest(".optical"),m=store.get(),x=px(e);e.preventDefault();
    if(optical){const id=optical.dataset.id,current=selectionIds(m),additive=e.ctrlKey||e.metaKey||e.shiftKey,next=additive?(current.includes(id)?current.filter(selected=>selected!==id):[...current,id]):current.includes(id)?current:[id];store.update(m=>setSelection(m,next),{source:"canvas-select"});drag=next.includes(id)?{kind:"element",id,ids:next,collapseOnClick:!additive&&current.includes(id)&&current.length>1,pointerId:e.pointerId,x,lastZ:zof(m,x),startClientX:e.clientX,startClientY:e.clientY,active:false,lastTime:0}:{kind:"none",pointerId:e.pointerId,active:false}}
    else{if(selectionIds(m).length)store.update(m=>setSelection(m,[]),{source:"canvas-select"});drag={kind:"pan",pointerId:e.pointerId,startX:x,startMin:m.view.min,startMax:m.view.max,startClientX:e.clientX,startClientY:e.clientY,active:false}}
    host.setPointerCapture(e.pointerId);
  };
  host.onpointermove=e=>{
    updateHover(e);
    if(!drag||e.pointerId!==drag.pointerId)return;
    if(drag.kind==="none")return;
    if(!drag.active){if(Math.hypot(e.clientX-drag.startClientX,e.clientY-drag.startClientY)<DRAG_THRESHOLD)return;drag.active=true;if(drag.kind==="element"){drag.lastTime=performance.now();host.classList.add("is-dragging");frame=requestAnimationFrame(autoExtend)}else host.classList.add("is-panning")}
    if(drag.kind==="pan"){
      const delta=(px(e)-drag.startX)/(R-L)*(drag.startMax-drag.startMin);store.update(m=>{m.view.min=drag.startMin-delta;m.view.max=drag.startMax-delta},{source:"canvas-view-live"});return
    }
    drag.x=px(e);setEdgeCue();store.update(m=>moveDragged(m),{source:"canvas-live"})
  };
  host.onpointerenter=updateHover;
  host.onpointerleave=hideHover;
  host.onpointerup=stopDrag;host.onpointercancel=stopDrag;host.onlostpointercapture=stopDrag;
  host.onwheel=e=>{e.preventDefault();const units=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*host.clientHeight:e.deltaY,scale=clamp(Math.exp(units*.0015),.25,4);zoomAt(store,scale,clamp((px(e)-L)/(R-L),0,1),"canvas-view-live")};

  zoomIn.onclick=()=>zoomAt(store,.8,.5,"canvas-view");
  zoomOut.onclick=()=>zoomAt(store,1.25,.5,"canvas-view");
  beamToggle.onclick=()=>{beamVisible=!beamVisible;beamToggle.setAttribute("aria-pressed",String(beamVisible));store.notify({source:"canvas-view"})};
  wireBoundary(minInput,"min");wireBoundary(maxInput,"max");

  function wireBoundary(input,side){
    const apply=()=>{const value=Number(input.value)/1000,m=store.get(),valid=input.value.trim()!==""&&Number.isFinite(value)&&(side==="min"?m.view.max-value>=MIN_SPAN:value-m.view.min>=MIN_SPAN);input.classList.toggle("invalid",!valid);input.setAttribute("aria-invalid",String(!valid));if(valid)store.update(m=>m.view[side]=value,{source:"canvas-view"});return valid};
    input.oninput=apply;input.onchange=()=>{if(!apply())syncControls(store.get(),true)};input.onkeydown=e=>{if(e.key==="Enter")input.blur()}
  }

  function moveDragged(m){if(drag?.kind!=="element")return;const z=zof(m,drag.x),delta=z-drag.lastZ;if(!delta)return;const ids=new Set(drag.ids);for(const element of m.elements)if(ids.has(element.id))element.z+=delta;drag.lastZ=z}
  function updateHover(event){
    const z=zof(store.get(),px(event)),wt=radiusAt(hoverCurves.T,z),ws=radiusAt(hoverCurves.S,z);
    positionValue.textContent=`${(z*1000).toFixed(2)} mm`;wtValue.textContent=wt===null?"—":formatBeamRadius(wt*1e6);wsValue.textContent=ws===null?"—":formatBeamRadius(ws*1e6);
    readout.classList.add("active");readout.setAttribute("aria-hidden","false")
  }
  function hideHover(){readout.classList.remove("active");readout.setAttribute("aria-hidden","true")}
  function setEdgeCue(){const side=drag?edgeAt(drag.x):"";if(side)host.dataset.extend=side;else delete host.dataset.extend}
  function autoExtend(now){
    if(!drag)return;const side=edgeAt(drag.x),pressure=edgePressure(drag.x,side),dt=Math.min(.08,Math.max(0,(now-drag.lastTime)/1000));drag.lastTime=now;
    if(side&&pressure>0&&dt>0)store.update(m=>{extendView(m,side,(.16+.54*pressure)*pressure*dt);moveDragged(m)},{source:"canvas-live"});
    frame=requestAnimationFrame(autoExtend)
  }
  function stopDrag(e){
    if(!drag||e?.pointerId!==undefined&&e.pointerId!==drag.pointerId)return;const pointerId=drag.pointerId,wasActive=drag.active,kind=drag.kind,collapseId=!wasActive&&drag.collapseOnClick?drag.id:null;drag=null;cancelAnimationFrame(frame);host.classList.remove("is-dragging","is-panning");delete host.dataset.extend;
    if(collapseId)store.update(m=>setSelection(m,[collapseId]),{source:"canvas-select"});
    if(host.hasPointerCapture?.(pointerId))try{host.releasePointerCapture(pointerId)}catch{}if(wasActive)store.notify({source:kind==="pan"?"canvas-view":"canvas-commit"})
  }

  function render(m,a){
    syncControls(m);
    host.innerHTML="";const svgDefs=S("defs"),beamClip=S("clipPath",{id:"beam-clip"});beamClip.append(S("rect",{x:L,y:68,width:R-L,height:236}));svgDefs.append(beamClip);host.append(svgDefs,S("rect",{x:12,y:12,width:W-24,height:H-24,rx:20,class:"canvas-stage"}));
    const minMM=m.view.min*1000,maxMM=m.view.max*1000,spanMM=maxMM-minMM,step=niceStep(spanMM/8),firstTick=Math.ceil(minMM/step)*step;
    host.append(S("text",{x:L,y:43,class:"canvas-kicker"},"OPTICAL PATH WORKSPACE"));
    host.append(S("rect",{x:L-2,y:62,width:EDGE+2,height:252,rx:15,class:"edge-zone edge-zone-left"}));
    host.append(S("rect",{x:R-EDGE,y:62,width:EDGE+2,height:252,rx:15,class:"edge-zone edge-zone-right"}));
    for(let zMM=firstTick;zMM<=maxMM+step*.001;zMM+=step){const x=xof(m,zMM/1000);host.append(S("line",{x1:x,y1:72,x2:x,y2:302,class:"cavity-grid"}));host.append(S("line",{x1:x,y1:Y-7,x2:x,y2:Y+7,class:"cavity-tick"}));host.append(S("text",{x,y:331,class:"axis-text","text-anchor":"middle"},formatTick(zMM,step)))}
    hoverCurves={T:caustic(m,"T",360,a),S:caustic(m,"S",360,a)};
    if(beamVisible)host.append(drawBeam(m,xof,hoverCurves));
    host.append(S("line",{x1:L,y1:Y,x2:R,y2:Y,class:"cavity-axis"}));
    host.append(S("circle",{cx:L,cy:Y,r:4,class:"axis-cap"}),S("circle",{cx:R,cy:Y,r:4,class:"axis-cap"}));
    const order=sorted(m);for(let i=0;i<order.length-1;i++)host.append(drawDistance(m,order[i],order[i+1],i,xof));
    const mirrors=order.filter(isMirror),first=mirrors[0]?.id,last=mirrors[mirrors.length-1]?.id;
    for(const e of order){const role=!isMirror(e)?null:(e.id===first||e.id===last)?"end":"fold";host.append(draw(m,e,xof,role))}
    host.append(S("text",{x:(L+R)/2,y:373,class:"axis-title","text-anchor":"middle"},"Sequential optical-path position  ·  millimetres"));
    warning.hidden=a.ok;if(!a.ok)warning.textContent=a.message
  }
  function syncControls(m,force=false){
    for(const[input,value]of[[minInput,m.view.min*1000],[maxInput,m.view.max*1000]])if(force||document.activeElement!==input){input.value=cleanBoundary(value);input.classList.remove("invalid");input.setAttribute("aria-invalid","false")}
  }
  return{render}
}

function drawDistance(m,left,right,index,xof){
  const start=xof(m,exitEdge(left)),end=xof(m,entranceEdge(right)),mid=(start+end)/2,y=Y+29,d=distanceBetween(left,right),text=`d${subscript(index+1)} = ${(d*1000).toFixed(2)} mm`,width=Math.max(104,text.length*7.8+18),g=S("g",{class:`distance-dimension${d<0?" invalid":""}`});
  g.append(S("line",{x1:start,y1:y,x2:end,y2:y,class:"distance-line"}),S("line",{x1:start,y1:y-7,x2:start,y2:y+7,class:"distance-cap"}),S("line",{x1:end,y1:y-7,x2:end,y2:y+7,class:"distance-cap"}),S("rect",{x:mid-width/2,y:y-14,width,height:28,rx:14,class:"distance-label-bg"}),S("text",{x:mid,y:y+4.5,class:"distance-label"},text));return g
}

function drawBeam(m,xof,beamData){
  const g=S("g",{class:"beam-envelope"}),curves=S("g",{"clip-path":"url(#beam-clip)"}),beams=[[beamData.S,"s"],[beamData.T,"t"]],points=beams.flatMap(([beam])=>beam.ok?beam.points:[]).filter(p=>Number.isFinite(p.w));
  if(!points.length)return g;const maxW=Math.max(...points.map(p=>p.w)),scale=maxW>0?52/maxW:0;
  for(const[beam,plane]of beams){
    if(!beam.ok)continue;const pts=beam.points.filter(p=>Number.isFinite(p.w));if(pts.length<2)continue;
    const upper=beamLine(pts,m,xof,scale,-1),lower=beamLine(pts,m,xof,scale,1),area=upper+" "+[...pts].reverse().map(p=>`L ${xof(m,p.z)} ${Y+p.w*scale}`).join(" ")+" Z";
    curves.append(S("path",{d:area,class:`beam-fill-${plane}`}),S("path",{d:upper,class:`beam-edge-${plane}`}),S("path",{d:lower,class:`beam-edge-${plane}`}))
  }
  const legend=S("g",{class:"beam-legend"});legend.append(S("line",{x1:L,y1:61,x2:L+17,y2:61,class:"t"}),S("text",{x:L+23,y:64},"T ±w"),S("line",{x1:L+68,y1:61,x2:L+85,y2:61,class:"s"}),S("text",{x:L+91,y:64},"S ±w"),S("text",{x:L+140,y:64},`scale: ${formatBeamRadius(maxW*1e6)}`));g.append(curves,legend);return g
}
function radiusAt(curve,z){
  const points=curve?.ok?curve.points:null;if(!points?.length||z<points[0].z||z>points[points.length-1].z)return null;
  let low=0,high=points.length-1;while(low<high){const mid=Math.floor((low+high)/2);if(points[mid].z<z)low=mid+1;else high=mid}const right=points[low],left=points[Math.max(0,low-1)];
  if(!Number.isFinite(left.w)||!Number.isFinite(right.w))return null;if(right.z===left.z)return right.w;const fraction=(z-left.z)/(right.z-left.z);return left.w+(right.w-left.w)*fraction
}
function beamLine(points,m,xof,scale,sign){return points.map((p,i)=>`${i?"L":"M"} ${xof(m,p.z)} ${Y+sign*p.w*scale}`).join(" ")}
function formatBeamRadius(value){return value>=1000?`${(value/1000).toFixed(2)} mm`:`${value>=100?value.toFixed(0):value.toFixed(1)} µm`}

function draw(m,e,xof,role){
  const x=xof(m,centerPosition(e)),selected=selectionIds(m).includes(e.id),ex=extent(e)/Math.max(MIN_SPAN,m.view.max-m.view.min)*(R-L),g=S("g",{class:`optical${selected?" selected":""}`,"data-id":e.id}),hitWidth=Math.max(64,ex+26),labelWidth=Math.max(58,e.label.length*9+26);
  g.append(S("rect",{x:x-hitWidth/2,y:82,width:hitWidth,height:224,rx:12,class:"optical-hit"}));
  if(selected)g.append(S("circle",{cx:x,cy:Y,r:61,class:"selection-halo"}));
  g.append(S("line",{x1:x,y1:Y-55,x2:x,y2:Y-37,class:"label-connector"}));
  g.append(S("rect",{x:x-labelWidth/2,y:Y-91,width:labelWidth,height:29,rx:14.5,class:"element-label-bg"}));
  g.append(S("text",{x,y:Y-72,class:"label"},e.label));
  if(e.type==="sphericalMirror"){
    const left=x<(L+R)/2,d=left?`M ${x+9} ${Y-51} Q ${x-16} ${Y} ${x+9} ${Y+51}`:`M ${x-9} ${Y-51} Q ${x+16} ${Y} ${x-9} ${Y+51}`;g.append(S("path",{d,class:"mirror mirror-shadow"}),S("path",{d,class:"mirror"}))
  }else if(e.type==="flatMirror")g.append(S("line",{x1:x,y1:Y-49,x2:x,y2:Y+49,class:"flat flat-shadow"}),S("line",{x1:x,y1:Y-49,x2:x,y2:Y+49,class:"flat"}));
  else if(e.type==="thinLens"){
    const d=`M ${x} ${Y-49} C ${x-15} ${Y-26},${x-15} ${Y+26},${x} ${Y+49} C ${x+15} ${Y+26},${x+15} ${Y-26},${x} ${Y-49} Z`;g.append(S("path",{d,class:"lens"}))
  }else if(e.type==="genericMatrix"){
    g.append(S("rect",{x:x-20,y:Y-39,width:40,height:78,rx:7,class:"generic-matrix"}),S("text",{x,y:Y+5,class:"generic-matrix-text"},"M"))
  }else{
    const width=Math.max(20,ex),rect=S("rect",{x:x-width/2,y:Y-43,width,height:86,rx:5,class:"medium"});if(e.type.includes("tilted")||e.type.includes("brewster"))rect.setAttribute("transform",`rotate(-12 ${x} ${Y})`);g.append(rect)
  }
  const positionX=xof(m,entranceEdge(e)),position=`${(e.z*1000).toFixed(2)} mm`,positionWidth=Math.max(72,position.length*7.2+18);g.append(S("rect",{x:positionX-positionWidth/2,y:Y+65,width:positionWidth,height:25,rx:12.5,class:"position-bg"}),S("text",{x:positionX,y:Y+82,class:"sub"},position));
  if(role){const text=role==="end"?"END MIRROR":"FOLD MIRROR",width=role==="end"?88:92,yy=Y+102;g.append(S("rect",{x:x-width/2,y:yy,width,height:23,rx:11.5,class:role==="end"?"boundary-badge":"fold-badge"}),S("text",{x,y:yy+16,class:"badge-text"},text))}
  return g
}

function edgeAt(x){return x<L+EDGE?"left":x>R-EDGE?"right":""}
function edgePressure(x,side){if(side==="left")return clamp((L+EDGE-x)/EDGE,0,1);if(side==="right")return clamp((x-(R-EDGE))/EDGE,0,1);return 0}
function extendView(m,side,fraction){const amount=Math.max(MIN_SPAN,m.view.max-m.view.min)*fraction;if(side==="left")m.view.min-=amount;else m.view.max+=amount}
function zoomAt(store,scale,anchor,source){store.update(m=>{const oldSpan=Math.max(MIN_SPAN,m.view.max-m.view.min),newSpan=clamp(oldSpan*scale,MIN_SPAN,MAX_SPAN),fixed=m.view.min+oldSpan*anchor;m.view.min=fixed-newSpan*anchor;m.view.max=m.view.min+newSpan},{source})}
function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
function cleanBoundary(value){return Number(value.toFixed(6)).toString()}
function niceStep(raw){const power=10**Math.floor(Math.log10(Math.max(raw,1e-9))),value=raw/power,multiplier=value<=1?1:value<=2?2:value<=2.5?2.5:value<=5?5:10;return multiplier*power}
function formatTick(value,step){const decimals=step>=10?0:step>=1?1:step>=.1?2:3;return Math.abs(value)<step*1e-9?"0":Number(value.toFixed(decimals)).toString()}
function subscript(value){return String(value).replace(/\d/g,d=>"₀₁₂₃₄₅₆₇₈₉"[d])}
