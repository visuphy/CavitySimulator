import{defs,distanceBetween,ensureViewContains,selectionIds,setDistanceBetween,setSelection,sorted}from"./model.js";
const TRASH_ICON='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6" /></svg>';
export function buildPalette(store){const p=document.querySelector("#palette");for(const[t,d]of Object.entries(defs)){const n=document.createElement("div");n.className="palette-item";n.draggable=true;n.innerHTML=`<span class="icon">${d.icon}</span><b>${shortPaletteName(d.name)}</b>`;n.ondragstart=e=>{e.dataTransfer.setData("application/x-cavity-simulator",t);e.dataTransfer.effectAllowed="copy"};p.append(n)}}
export function initInspector(store){
  const h=document.querySelector("#inspector");
  return{render(m){
    const e=m.elements.find(x=>x.id===m.selectedId);if(!e){h.className="muted inspector-empty";h.textContent="Select an element.";return}
    h.className="";const d=defs[e.type];h.innerHTML=`<b>${d.name}</b><div class="form"></div><div class="form-actions"><button class="danger del">Delete element</button></div>`;const f=h.querySelector(".form");
    add(f,{label:"Label",value:e.label,type:"text",live:v=>store.update(m=>{const q=m.elements.find(x=>x.id===e.id);if(q)q.label=v},{source:"inspector-live"}),commit:()=>store.notify({source:"inspector-commit"})});
    add(f,{label:d.kind==="medium"?"Entrance-edge position":"Absolute position",unit:"mm",value:e.z*1000,step:.1,live:v=>store.update(m=>{const q=m.elements.find(x=>x.id===e.id);if(q){q.z=+v/1000;ensureViewContains(m)}},{source:"inspector-live"}),commit:()=>store.notify({source:"inspector-commit"})});
    const order=sorted(m),index=order.findIndex(x=>x.id===e.id),next=order[index+1];if(next)add(f,{label:`Clear distance d to ${next.label}`,unit:"mm",value:cleanNumber(distanceBetween(e,next)*1000),step:.1,live:v=>store.update(m=>{setDistanceBetween(m,e.id,next.id,+v/1000);ensureViewContains(m)},{source:"inspector-live"}),commit:()=>store.notify({source:"inspector-commit"})});
    for(const[k,l,u,s,step]of d.fields)add(f,{label:l,unit:u,value:e.props[k]*s,step,live:v=>store.update(m=>{const q=m.elements.find(x=>x.id===e.id);if(q)q.props[k]=+v/s},{source:"inspector-live"}),commit:()=>store.notify({source:"inspector-commit"})});
    h.querySelector(".del").onclick=()=>store.removeById(e.id)
  }}
}
function add(host,{label,value,unit="",step=.1,type="number",disabled=false,placeholder="",live,commit}){const l=document.createElement("label"),s=document.createElement("span"),i=document.createElement("input");s.textContent=label+(unit?` (${unit})`:"");i.type=type;i.value=value;i.disabled=disabled;i.placeholder=placeholder;if(type==="number")i.step=step;i.oninput=e=>{if(type==="number"&&e.target.value==="")return;live?.(e.target.value)};i.onchange=()=>commit?.();l.append(s,i);host.append(l)}
export function initTable(store,onShowMatrix){
  const b=document.querySelector("#setupBody"),typeDialog=document.querySelector("#elementTypeDialog"),typeDialogTitle=document.querySelector("#elementTypeDialogTitle"),typeOptions=document.querySelector("#elementTypeOptions"),typeCloseBtn=document.querySelector("#elementTypeCloseBtn");
  typeCloseBtn.onclick=()=>typeDialog.close();typeDialog.onclick=e=>{if(e.target===typeDialog)typeDialog.close()};
  return{render(m){
    b.innerHTML="";
    const order=sorted(m);
    order.forEach((e,i)=>{
      const next=order[i+1]||null,tr=document.createElement("tr");
      tr.dataset.id=e.id;
      if(selectionIds(m).includes(e.id))tr.className="selected";
      tr.append(cell(String(i+1)),elementCell(e),absCell(e),propsCell(e),actionCell(e));
      tr.onclick=ev=>{
        if(ev.target.closest("input,button,select,label"))return;
        store.update(m=>{const current=selectionIds(m),additive=ev.ctrlKey||ev.metaKey||ev.shiftKey;setSelection(m,additive?(current.includes(e.id)?current.filter(id=>id!==e.id):[...current,e.id]):[e.id])},{source:"table-select"})
      };
      b.append(tr);if(next)b.append(distanceRow(e,next,i))
    })
  }}
  function elementCell(e){
    const td=document.createElement("td");
    td.className="element-cell";
    const i=input(e.label,"text");
    const type=document.createElement("span");
    type.className="element-type";
    type.textContent=defs[e.type].name;
    wire(i,v=>store.update(m=>{
      const q=m.elements.find(x=>x.id===e.id);
      if(q)q.label=v
    },{source:"table-live"}));
    td.append(i,type);
    return td
  }
  function absCell(e){
    const td=document.createElement("td");
    td.className="position-cell";
    const i=input(e.z*1000);
    i.title=defs[e.type].kind==="medium"?"Entrance-edge position (mm)":"Absolute position (mm)";
    wire(i,v=>store.update(m=>{
      const q=m.elements.find(x=>x.id===e.id);
      if(q)q.z=+v/1000;ensureViewContains(m)
    },{source:"table-live"}),()=>store.notify({source:"table-position-commit"}));
    td.append(i);
    return td
  }
  function distanceRow(left,right,index){
    const tr=document.createElement("tr"),td=document.createElement("td"),wrap=document.createElement("div"),badge=document.createElement("span"),names=document.createElement("span"),rule=document.createElement("span"),unit=document.createElement("span"),matrixBtn=document.createElement("button"),i=input(cleanNumber(distanceBetween(left,right)*1000));
    tr.className="distance-row";tr.dataset.id=right.id;td.colSpan=5;wrap.className="distance-editor";badge.className="distance-index";badge.textContent=`d${index+1}`;names.className="distance-elements";names.textContent=`${left.label} edge → ${right.label} edge`;rule.className="distance-rule";unit.className="distance-unit";unit.textContent="mm";i.min=0;i.title=`Clear edge-to-edge distance from ${left.label} to ${right.label} (mm)`;
    matrixBtn.className="row-matrix icon-button";matrixBtn.innerHTML='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 3H2v18h2M20 3h2v18h-2M8 8h2m4 0h2M8 16h2m4 0h2" /></svg>';matrixBtn.title="Show distance matrix";matrixBtn.setAttribute("aria-label",`Show matrix for distance from ${left.label} to ${right.label}`);matrixBtn.onclick=ev=>{ev.stopPropagation();onShowMatrix?.({kind:"distance",leftId:left.id,rightId:right.id})};
    wire(i,v=>store.update(m=>{setDistanceBetween(m,left.id,right.id,+v/1000);ensureViewContains(m)},{source:"table-live"}),()=>store.notify({source:"table-position-commit"}));
    wrap.append(badge,names,rule,i,unit,matrixBtn);td.append(wrap);tr.append(td);return tr
  }
  function propsCell(e){
    const td=document.createElement("td"),w=document.createElement("div");
    td.className="properties-cell";
    w.className="property-editors";
    for(const[k,l,u,s,step]of defs[e.type].fields){
      const lab=document.createElement("label"),cap=document.createElement("span"),i=input(e.props[k]*s);
      lab.className="property-editor";
      cap.textContent=compactField(l,u);
      i.step=step;
      i.title=l+(u?` (${u})`:"");
      wire(i,v=>store.update(m=>{
        const q=m.elements.find(x=>x.id===e.id);
        if(q)q.props[k]=+v/s
      },{source:"table-live"}));
      lab.append(cap,i);
      w.append(lab)
    }
    td.append(w);
    return td
  }
  function actionCell(e){
    const td=document.createElement("td"),wrap=document.createElement("div"),typeBtn=document.createElement("button"),matrixBtn=document.createElement("button"),btn=document.createElement("button");
    wrap.className="row-actions";
    typeBtn.className="row-type icon-button";
    typeBtn.innerHTML='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M7 7h11m-3-3 3 3-3 3M17 17H6m3 3-3-3 3-3" /></svg>';
    typeBtn.title="Change element type";
    typeBtn.setAttribute("aria-label",`Change type of ${e.label}`);
    typeBtn.onclick=ev=>{ev.stopPropagation();showTypeDialog(e)};
    matrixBtn.className="row-matrix icon-button";
    matrixBtn.innerHTML='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 3H2v18h2M20 3h2v18h-2M8 8h2m4 0h2M8 16h2m4 0h2" /></svg>';
    matrixBtn.title="Show element matrix";
    matrixBtn.setAttribute("aria-label",`Show matrix for ${e.label}`);
    matrixBtn.onclick=ev=>{ev.stopPropagation();onShowMatrix?.({kind:"element",id:e.id})};
    btn.className="row-delete icon-button";
    btn.innerHTML=TRASH_ICON;
    btn.title="Delete element";
    btn.setAttribute("aria-label",`Delete ${e.label}`);
    btn.onclick=ev=>{ev.stopPropagation();store.removeById(e.id)};
    wrap.append(typeBtn,matrixBtn,btn);td.append(wrap);
    return td
  }
  function showTypeDialog(element){
    typeDialogTitle.textContent=`Change ${element.label} type`;typeOptions.innerHTML="";
    for(const[type,d]of Object.entries(defs)){const option=document.createElement("button");option.type="button";option.className=`type-option${type===element.type?" current":""}`;option.setAttribute("aria-pressed",String(type===element.type));option.innerHTML=`<span class="icon">${d.icon}</span><span>${d.name}</span>`;option.onclick=()=>{store.changeType(element.id,type);typeDialog.close()};typeOptions.append(option)}
    if(!typeDialog.open)typeDialog.showModal()
  }
  function wire(i,live,commit){
    i.onfocus=()=>{
      const tr=i.closest("tr");if(tr)selectOnly(tr.dataset.id)
    };
    i.oninput=e=>{
      if(i.type==="number"&&e.target.value==="")return;
      live(e.target.value)
    };
    i.onchange=()=>commit?commit():store.notify({source:"table-commit"})
  }
  function selectOnly(id){const m=store.get();if(id&&(selectionIds(m).length!==1||m.selectedId!==id))store.update(m=>setSelection(m,[id]),{source:"table-live"})}
}
function compactField(label,unit){
  const names={
    "Radius of curvature":"R",
    "Angle of incidence":"AOI",
    "Focal length":"f",
    "Length":"L",
    "Thickness":"L",
    "Length along beam":"L",
    "Face-normal thickness":"L",
    "Refractive index":"n",
    "External AOI":"AOI"
  };
  const base=names[label]||label;
  return unit?`${base} ${unit}`:base
}
function shortPaletteName(name){
  return name
    .replace("Generic ABCD ","ABCD ")
    .replace("Plane-parallel ","")
    .replace("p-p ","")
    .replace("Spherical ","Sph. ")
    .replace("Brewster ","Br. ")
    .replace("Tilted ","Tilt. ");
}
function cell(text){const td=document.createElement("td");td.textContent=text;return td}
function input(value,type="number"){const i=document.createElement("input");i.className="table-input";i.type=type;i.value=value;if(type==="number")i.step=.1;return i}
function cleanNumber(value){return Number(value.toFixed(6))}
