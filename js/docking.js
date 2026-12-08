const POPUP_ICON='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>',DOCK_ICON='<svg class="ui-icon" viewBox="0 0 24 24"><path d="M10 20H4v-6m0 6 9-9M6 10V5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5" /></svg>';
export function initDocking(){
  const states=new Map();let popupNumber=0;

  document.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-dock-toggle]");if(!button)return;const target=button.closest("[data-dockable]");if(!target)return;
    event.preventDefault();event.stopPropagation();undock(target)
  });

  function undock(target){
    if(states.has(target))return;const rect=target.getBoundingClientRect(),width=Math.round(Math.max(520,Math.min(900,rect.width))),height=Math.round(Math.max(430,Math.min(760,rect.height))),name=`cavity-simulator-plot-${++popupNumber}`,features=`popup=yes,resizable=yes,scrollbars=yes,width=${width},height=${height}`,_popup=window.open("",name,features);
    if(!_popup){alert("The plot popup was blocked. Allow popups for this page and try again.");return}
    const placeholder=document.createComment("plot-dock-origin"),title=target.querySelector("h2,strong")?.textContent?.trim()||"Cavity Simulator plot",state={popup:_popup,placeholder,closing:false,resizeFrame:0,poll:0};target.before(placeholder);states.set(target,state);
    preparePopup(_popup,title);target.classList.add("popup-plot");_popup.document.body.append(target);updateButton(target,true);
    const button=target.querySelector("[data-dock-toggle]");state.dockClick=event=>{event.preventDefault();event.stopPropagation();dock(target,true)};button?.addEventListener("click",state.dockClick);
    state.beforeUnload=()=>{if(!state.closing)dock(target,false)};_popup.addEventListener("beforeunload",state.beforeUnload);
    state.destroy=()=>destroy(target);target.addEventListener("dockdestroy",state.destroy);
    state.resize=()=>scheduleResize(target,state);_popup.addEventListener("resize",state.resize);
    if(_popup.ResizeObserver){state.observer=new _popup.ResizeObserver(state.resize);state.observer.observe(target)}
    state.poll=_popup.setInterval(()=>{if(_popup.closed&&!state.closing)dock(target,false)},500);_popup.focus();scheduleResize(target,state)
  }

  function dock(target,closePopup){
    const state=states.get(target);if(!state)return;state.closing=true;teardown(target,state);target.classList.remove("popup-plot");state.placeholder.replaceWith(target);states.delete(target);updateButton(target,false);requestAnimationFrame(()=>resizePlots(target));if(closePopup&&!state.popup.closed)state.popup.close()
  }

  function destroy(target){
    const state=states.get(target);if(!state)return;state.closing=true;teardown(target,state);state.placeholder.remove();states.delete(target);if(!state.popup.closed)state.popup.close()
  }

  function teardown(target,state){
    state.observer?.disconnect();cancelAnimationFrame(state.resizeFrame);state.popup.clearInterval(state.poll);state.popup.removeEventListener("beforeunload",state.beforeUnload);state.popup.removeEventListener("resize",state.resize);target.removeEventListener("dockdestroy",state.destroy);target.querySelector("[data-dock-toggle]")?.removeEventListener("click",state.dockClick)
  }
  function preparePopup(_popup,title){
    _popup.document.open();_popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} — Cavity Simulator</title></head><body class="plot-popup-body"></body></html>`);_popup.document.close();
    document.querySelectorAll('link[rel="stylesheet"],style').forEach(source=>{const copy=source.cloneNode(true);if(copy.tagName==="LINK")copy.href=source.href;_popup.document.head.append(copy)})
  }
  function scheduleResize(target,state){cancelAnimationFrame(state.resizeFrame);state.resizeFrame=requestAnimationFrame(()=>resizePlots(target))}
  function resizePlots(target){if(!window.Plotly?.Plots?.resize)return;target.querySelectorAll(".js-plotly-plot").forEach(host=>{try{window.Plotly.Plots.resize(host)}catch{}})}
  function updateButton(target,poppedOut){const button=target.querySelector("[data-dock-toggle]");if(!button)return;const name=target.querySelector("#caustic")?"Beam caustic":"stability";button.innerHTML=poppedOut?DOCK_ICON:POPUP_ICON;button.title=poppedOut?"Dock plot":"Open plot in popup window";button.setAttribute("aria-label",`${poppedOut?"Dock":"Open"} ${name} plot${poppedOut?"":" in popup window"}`);button.setAttribute("aria-pressed",String(poppedOut))}
}

function escapeHtml(value){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char])}
