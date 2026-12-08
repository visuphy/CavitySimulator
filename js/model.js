export const defs={
  sphericalMirror:{name:"Spherical mirror",icon:"◖",short:"M",kind:"mirror",defaults:{R:.2,angleDeg:0},fields:[["R","Radius of curvature","mm",1000,1],["angleDeg","AOI","°",1,.1]]},
  flatMirror:{name:"Flat mirror",icon:"┃",short:"FM",kind:"mirror",defaults:{angleDeg:0},fields:[["angleDeg","AOI","°",1,.1]]},
  thinLens:{name:"Thin lens",icon:"◐",short:"L",kind:"thin",defaults:{f:.1},fields:[["f","Focal length","mm",1000,1]]},
  genericMatrix:{name:"Generic ABCD matrix",icon:"▦",short:"G",kind:"thin",defaults:{A:1,B:0,C:0,D:1},fields:[["A","A","",1,.001],["B","B","m",1,.001],["C","C","m⁻¹",1,.001],["D","D","",1,.001]]},
  plate:{name:"Plane-parallel plate",icon:"▭",short:"P",kind:"medium",defaults:{L:.01,n:1.5},fields:[["L","Thickness","mm",1000,.1],["n","Index n","",1,.001]]},
  tiltedCrystal:{name:"Tilted p-p crystal",icon:"▱",short:"TC",kind:"medium",defaults:{L:.015,n:1.5,angleDeg:5},fields:[["L","Length along beam","mm",1000,.1],["n","Index n","",1,.001],["angleDeg","External AOI","°",1,.1]]},
  tiltedPlate:{name:"Tilted p-p plate",icon:"▱",short:"TP",kind:"medium",defaults:{L:.01,n:1.5,angleDeg:5},fields:[["L","Face-normal thickness","mm",1000,.1],["n","Index n","",1,.001],["angleDeg","External AOI","°",1,.1]]},
  brewsterCrystal:{name:"Brewster p-p crystal",icon:"▱",short:"BC",kind:"medium",defaults:{L:.015,n:1.5},fields:[["L","Length along beam","mm",1000,.1],["n","Index n","",1,.001]]},
  brewsterPlate:{name:"Brewster p-p plate",icon:"▱",short:"BP",kind:"medium",defaults:{L:.01,n:1.5},fields:[["L","Face-normal thickness","mm",1000,.1],["n","Index n","",1,.001]]}
};

const demo=()=>[
{id:crypto.randomUUID(),type:"sphericalMirror",label:"M1",z:.04,props:{R:.2,angleDeg:5}},
{id:crypto.randomUUID(),type:"sphericalMirror",label:"M2",z:.42,props:{R:.2,angleDeg:5}}
];

export function createStore(){
  let m={wavelength:800e-9,elements:demo(),selectedId:null,selectedIds:[],view:{min:0,max:.47}};
  const listeners=new Set(),past=[],future=[];let queued=false,pending={},activeHistory=null;
  const emit=(meta={})=>{pending={...pending,...meta};if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const now=pending;pending={};listeners.forEach(fn=>fn(m,now))})};
  const snapshot=()=>structuredClone({wavelength:m.wavelength,elements:m.elements,selectedId:m.selectedId,selectedIds:selectionIds(m)});
  const changed=before=>JSON.stringify([before.wavelength,before.elements])!==JSON.stringify([m.wavelength,m.elements]);
  const pushPast=state=>{past.push(state);if(past.length>100)past.shift()};
  const commitHistory=()=>{if(!activeHistory)return;pushPast(activeHistory.before);activeHistory=null};
  const liveSource=source=>source==="canvas-live"||source==="table-live"||source==="inspector-live"||source==="wavelength-live";
  const record=(before,meta={})=>{
    if(!changed(before))return;const source=meta.source||"";
    if(liveSource(source)){if(activeHistory&&activeHistory.source!==source)commitHistory();if(!activeHistory){activeHistory={source,before};future.length=0}}
    else{commitHistory();pushPast(before);future.length=0}
  };
  const restore=state=>{const refit=endMirrorsMoved(m.elements,state.elements);m.wavelength=state.wavelength;m.elements=structuredClone(state.elements);setSelection(m,state.selectedIds??(state.selectedId?[state.selectedId]:[]));if(refit){const target=fittedView(m);if(target)m.view=target}else ensureViewContains(m)};
  return{
    get:()=>m,
    subscribe:fn=>(listeners.add(fn),()=>listeners.delete(fn)),
    update:(fn,meta={})=>{const before=snapshot();fn(m);record(before,meta);emit(meta)},
    replace:x=>{const before=snapshot();commitHistory();m=x;normalizeModel(m);setSelection(m,[]);if(!validView(m.view))m.view=fittedView(m)??{min:0,max:.5};record(before,{source:"replace"});emit({source:"replace"})},
    add:(type,z)=>{const d=defs[type];if(!d)return;const before=snapshot();commitHistory();const n=m.elements.filter(e=>e.type===type).length+1,e={id:crypto.randomUUID(),type,label:d.short+n,z,props:structuredClone(d.defaults)};if(d.kind==="medium")e.z-=extent(e)/2;m.elements.push(e);setSelection(m,[e.id]);record(before,{source:"add"});emit({source:"add"})},
    changeType:(id,type)=>{const d=defs[type],e=m.elements.find(e=>e.id===id);if(!d||!e||e.type===type)return;const before=snapshot(),props=structuredClone(d.defaults);commitHistory();for(const key of Object.keys(props))if(Number.isFinite(e.props?.[key]))props[key]=e.props[key];e.type=type;e.props=props;ensureViewContains(m);record(before,{source:"change-type"});emit({source:"change-type"})},
    removeById:id=>{if(!m.elements.some(e=>e.id===id))return;const before=snapshot();commitHistory();m.elements=m.elements.filter(e=>e.id!==id);setSelection(m,selectionIds(m).filter(selected=>selected!==id));record(before,{source:"delete"});emit({source:"delete"})},
    removeByIds:ids=>{const remove=new Set(ids),before=snapshot();if(!m.elements.some(e=>remove.has(e.id)))return;commitHistory();m.elements=m.elements.filter(e=>!remove.has(e.id));setSelection(m,selectionIds(m).filter(id=>!remove.has(id)));record(before,{source:"delete"});emit({source:"delete"})},
    notify:(meta={})=>{if(meta.source?.includes("commit")){if(activeHistory&&endMirrorsMoved(activeHistory.before.elements,m.elements)){const target=fittedView(m);if(target)m.view=target}commitHistory()}emit(meta)},
    undo:()=>{commitHistory();const previous=past.pop();if(!previous)return false;future.push(snapshot());restore(previous);emit({source:"history"});return true},
    redo:()=>{commitHistory();const next=future.pop();if(!next)return false;pushPast(snapshot());restore(next);emit({source:"history"});return true},
    canUndo:()=>Boolean(activeHistory||past.length),
    canRedo:()=>future.length>0
  }
}
export function selectionIds(m){const ids=Array.isArray(m.selectedIds)?m.selectedIds:m.selectedId?[m.selectedId]:[];return[...new Set(ids)].filter(id=>m.elements.some(e=>e.id===id))}
export function setSelection(m,ids){m.selectedIds=[...new Set(ids)].filter(id=>m.elements.some(e=>e.id===id));m.selectedId=m.selectedIds.at(-1)??null}
const MODEL_KEYS=new Set(["wavelength","elements","view","selectedId","selectedIds"]),ELEMENT_KEYS=new Set(["id","type","label","z","props"]);
export function normalizeModel(m){for(const key of Object.keys(m))if(!MODEL_KEYS.has(key))delete m[key];m.elements=(m.elements||[]).map(e=>Object.fromEntries(Object.entries(e).filter(([key])=>ELEMENT_KEYS.has(key))));return m}
function endMirrorsMoved(beforeElements,afterElements){const before=endMirrorPositions(beforeElements),after=endMirrorPositions(afterElements),ids=new Set([...before.keys(),...after.keys()]);for(const id of ids)if(before.get(id)!==after.get(id))return true;return false}
function endMirrorPositions(elements){const mirrors=elements.filter(e=>defs[e.type]?.kind==="mirror").sort((a,b)=>a.z-b.z),ends=mirrors.length>1?[mirrors[0],mirrors[mirrors.length-1]]:mirrors;return new Map(ends.map(e=>[e.id,e.z]))}
export const sorted=m=>[...m.elements].sort((a,b)=>a.z-b.z);
export const extent=e=>{
  if(defs[e.type]?.kind!=="medium")return 0;const L=Math.max(0,e.props.L||0),n=e.props.n;
  if(e.type==="tiltedPlate"&&n>0){const s=Math.sin((e.props.angleDeg||0)*Math.PI/180)/n;if(Math.abs(s)<=1){const cosInternal=Math.sqrt(1-s*s);if(cosInternal>1e-12)return L/cosInternal}}
  if(e.type==="brewsterPlate"&&n>0)return L*Math.sqrt(1+n*n)/n;
  return L
};
export const isMirror=e=>defs[e.type]?.kind==="mirror";
export const entranceEdge=e=>e.z;
export const exitEdge=e=>e.z+extent(e);
export const centerPosition=e=>e.z+extent(e)/2;
export const distanceBetween=(left,right)=>entranceEdge(right)-exitEdge(left);
export function setDistanceBetween(m,leftId,rightId,value){
  const order=sorted(m),rightIndex=order.findIndex(e=>e.id===rightId);if(rightIndex<1||order[rightIndex-1].id!==leftId)return false;const delta=value-distanceBetween(order[rightIndex-1],order[rightIndex]);for(let i=rightIndex;i<order.length;i++)order[i].z+=delta;return true
}
export function fittedView(m,padding=.12){
  if(!m.elements.length)return null;const lo=Math.min(...m.elements.map(entranceEdge)),hi=Math.max(...m.elements.map(exitEdge)),contentSpan=Math.max(.05,hi-lo),pad=contentSpan*padding;return{min:lo-pad,max:hi+pad}
}
export function ensureViewContains(m,padding=.08){
  const target=fittedView(m,padding);if(!target)return;const currentSpan=Math.max(.05,m.view.max-m.view.min),pad=currentSpan*padding;if(target.min<m.view.min)m.view.min=target.min-pad;if(target.max>m.view.max)m.view.max=target.max+pad
}
export function shrinkViewToElements(m,padding=.12){
  const target=fittedView(m,padding);if(target&&target.max-target.min<m.view.max-m.view.min)m.view=target
}
function validView(view){return view&&Number.isFinite(view.min)&&Number.isFinite(view.max)&&view.max-view.min>=.01}
