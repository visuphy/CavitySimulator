import{defs,distanceBetween,entranceEdge,exitEdge,extent,isMirror,setDistanceBetween,sorted}from"./model.js";

const DEG=Math.PI/180,EPS=1e-12,C0=299792458;
const I=()=>({A:1,B:0,C:0,D:1});
const space=L=>({A:1,B:L,C:0,D:1});
const mul=(l,r)=>({A:l.A*r.A+l.B*r.C,B:l.A*r.B+l.B*r.D,C:l.C*r.A+l.D*r.C,D:l.C*r.B+l.D*r.D});
const compose=ops=>ops.reduce((a,o)=>mul(o.matrix||o,a),I());

function internal(a,n){const s=Math.sin(a)/n;return Math.abs(s)<=1?Math.asin(s):NaN}
function bTilt(e,plane,pathLength){const n=e.props.n,a=(e.props.angleDeg||0)*DEG,b=internal(a,n);if(!(n>0)||!Number.isFinite(b))return NaN;const path=pathLength?e.props.L:e.props.L/Math.cos(b);return plane==="S"?path/n:path/n*Math.pow(Math.cos(a)/Math.cos(b),2)}
function bBrewster(e,plane,pathLength){const n=e.props.n;if(!(n>0))return NaN;const a=Math.atan(n),b=internal(a,n),path=pathLength?e.props.L:e.props.L/Math.cos(b);return plane==="S"?path/n:path/n*Math.pow(Math.cos(a)/Math.cos(b),2)}

export function matrix(e,plane="T"){switch(e.type){
case"sphericalMirror":{const a=(e.props.angleDeg||0)*DEG,R=e.props.R;if(!R||Math.abs(Math.cos(a))<EPS)return null;return{A:1,B:0,C:plane==="T"?-2/(R*Math.cos(a)):-2*Math.cos(a)/R,D:1}}
case"flatMirror":return I();
case"thinLens":return e.props.f?{A:1,B:0,C:-1/e.props.f,D:1}:null;
case"genericMatrix":return{A:e.props.A,B:e.props.B,C:e.props.C,D:e.props.D};
case"plate":return{A:1,B:e.props.L/e.props.n,C:0,D:1};
case"tiltedCrystal":return{A:1,B:bTilt(e,plane,true),C:0,D:1};
case"tiltedPlate":return{A:1,B:bTilt(e,plane,false),C:0,D:1};
case"brewsterCrystal":return{A:1,B:bBrewster(e,plane,true),C:0,D:1};
case"brewsterPlate":return{A:1,B:bBrewster(e,plane,false),C:0,D:1};
default:return I()
}}

export function validate(m){
  const order=sorted(m),mirrors=order.filter(isMirror);
  if(mirrors.length<2)return{ok:false,message:`A standing-wave cavity needs at least two mirrors; found ${mirrors.length}. Internal mirrors are allowed.`};
  const left=mirrors[0],right=mirrors[mirrors.length-1];
  if(!(right.z>left.z))return{ok:false,message:"The last end mirror must be after the first end mirror."};
  for(const e of order){const s=entranceEdge(e),t=exitEdge(e);if(s<left.z-EPS||t>right.z+EPS)return{ok:false,message:`${e.label} lies outside the two end mirrors. Move it between ${left.label} and ${right.label}, or add a mirror farther out.`}}
  const inside=order.filter(e=>e.id!==left.id&&e.id!==right.id);let cursor=left.z;
  for(const e of inside){const s=entranceEdge(e),t=exitEdge(e);if(s<cursor-EPS)return{ok:false,message:`${e.label} overlaps the previous finite element or is placed inside it. Move the elements apart.`};cursor=Math.max(cursor,t)}
  return{ok:true,left,right,inside,order,mirrors}
}

function forwardOps(m,plane){
  const v=validate(m);if(!v.ok)return v;let z=v.left.z;const ops=[];
  for(const e of v.inside){
    const s=entranceEdge(e),t=exitEdge(e),g=s-z;if(g>EPS)ops.push({kind:"space",z0:z,z1:s,matrix:space(g)});
    const M=matrix(e,plane);
    if(!finiteMatrix(M))return{ok:false,message:`Invalid parameters in ${e.label}.`};
    ops.push({kind:isMirror(e)?"internalMirror":"element",element:e,z0:s,z1:t,matrix:M});z=t
  }
  const g=v.right.z-z;if(g>EPS)ops.push({kind:"space",z0:z,z1:v.right.z,matrix:space(g)});
  return{...v,ops}
}
function eigen(M){const disc=(M.A+M.D)**2-4;if(disc>=0)return null;if(Math.abs(M.C)>EPS){const r=Math.sqrt(-disc),q={re:(M.A-M.D)/(2*M.C),im:r/(2*M.C)};return q.im>0?q:{re:q.re,im:-q.im}}return null}
function tq(M,q){const nr=M.A*q.re+M.B,ni=M.A*q.im,dr=M.C*q.re+M.D,di=M.C*q.im,d=dr*dr+di*di;return{re:(nr*dr+ni*di)/d,im:(ni*dr-nr*di)/d}}
function inv(q){const d=q.re*q.re+q.im*q.im;return{re:q.re/d,im:-q.im/d}}
export function radius(q,lambda){const r=inv(q);return r.im<0?Math.sqrt(-lambda/(Math.PI*r.im)):NaN}

export function analyzePlane(m,plane){
  const o=forwardOps(m,plane);if(!o.ok)return o;
  const F=compose(o.ops),B=compose([...o.ops].reverse()),ML=matrix(o.left,plane),MR=matrix(o.right,plane);
  if(!finiteMatrix(ML)||!finiteMatrix(MR))return{ok:false,message:"Invalid end-mirror parameters."};
  const rt=mul(ML,mul(B,mul(MR,F))),P=(rt.A+rt.D)/2,stable=Math.abs(P)<1,q=stable?eigen(rt):null;
  return{...o,plane,roundTrip:rt,P,stable,q}
}

export function analyze(m){
  const T=analyzePlane(m,"T");if(!T.ok)return T;const S=analyzePlane(m,"S");if(!S.ok)return S;
  const oneWayOpticalLength=opticalLength(T);
  return{ok:true,T,S,stable:T.stable&&S.stable,left:T.left,right:T.right,mirrors:T.mirrors,oneWayOpticalLength,roundTripOpticalLength:2*oneWayOpticalLength,repetitionRate:C0/(2*oneWayOpticalLength)}
}

function finiteMatrix(M){return M&&Number.isFinite(M.A)&&Number.isFinite(M.B)&&Number.isFinite(M.C)&&Number.isFinite(M.D)}
function opticalLength(a){return a.right.z-a.left.z+a.order.reduce((sum,e)=>defs[e.type]?.kind==="medium"?sum+(e.props.n-1)*extent(e):sum,0)}

export function caustic(m,plane,nTarget=260,fullAnalysis=null){
  const full=fullAnalysis||analyze(m);if(!full.ok)return{ok:false,message:full.message};const a=full[plane];if(!a?.ok||!a.stable||!a.q)return{ok:false,message:a?.message||`${plane} plane is unstable.`};
  const total=a.right.z-a.left.z,target=Math.max(total/nTarget,1e-6),pts=[];let q={...a.q},z=a.left.z;pts.push({z,w:radius(q,m.wavelength)});
  for(const o of a.ops){const L=o.z1-o.z0;if(o.kind==="space"){const n=Math.max(1,Math.ceil(L/target)),dz=L/n;for(let i=0;i<n;i++){q=tq(space(dz),q);z+=dz;pts.push({z,w:radius(q,m.wavelength)})}}else if(L>EPS&&Math.abs(o.matrix.C)<EPS&&Math.abs(o.matrix.A-1)<EPS&&Math.abs(o.matrix.D-1)<EPS){const n=Math.max(2,Math.ceil(L/target)),dz=L/n,dB=o.matrix.B/n;for(let i=0;i<n;i++){q=tq({A:1,B:dB,C:0,D:1},q);z+=dz;pts.push({z,w:radius(q,m.wavelength)})}}else{q=tq(o.matrix,q);z=o.z1;pts.push({z,w:radius(q,m.wavelength)})}}
  let min=pts[0];for(const p of pts)if(Number.isFinite(p.w)&&p.w<min.w)min=p;return{ok:true,points:pts,min,analysis:a}
}

export function catalog(m){
  const out=[],order=sorted(m);
  order.forEach((e,i)=>{out.push({key:`${e.id}::z`,label:`${e.label} · ${defs[e.type]?.kind==="medium"?"entrance-edge position":"absolute position"}`,unit:"mm",scale:1000,value:e.z});if(i<order.length-1){const next=order[i+1];out.push({key:`${e.id}::d::${next.id}`,label:`Clear gap ${e.label} edge → ${next.label} edge`,unit:"mm",scale:1000,value:distanceBetween(e,next)})}for(const[f,l,u,s]of defs[e.type].fields)out.push({key:`${e.id}::${f}`,label:`${e.label} · ${l}`,unit:u,scale:s,value:e.props[f]})});
  return out
}
export function setParameter(m,key,value){const[id,field,otherId]=key.split("::");const e=m.elements.find(x=>x.id===id);if(!e)return;if(field==="z"){e.z=value;return}if(field==="d"){setDistanceBetween(m,id,otherId,value);return}e.props[field]=value}
export function scan(m,key,value){const c=structuredClone(m);setParameter(c,key,value);return analyze(c)}
