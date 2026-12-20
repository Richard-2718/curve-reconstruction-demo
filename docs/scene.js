'use strict';
// Orthographic projection. Positive depth points away from the viewer.
function drawCurve(canvas,model,state,frameOn,step){
  const {points,frames}=model;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const pixel=Math.min(2.5,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*pixel)||canvas.height!==Math.round(h*pixel)){
    canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
  }
  const c=canvas.getContext('2d');
  c.setTransform(pixel,0,0,pixel,0,0);c.clearRect(0,0,w,h);
  const small=w<500;
  const yaw=state.yaw*Math.PI/180,elev=state.pitch*Math.PI/180;
  const ca=Math.cos(yaw),sa=Math.sin(yaw),ce=Math.cos(elev),se=Math.sin(elev);
  const rotate=([x,y,z])=>[x*ca-y*sa,-(x*sa+y*ca)*se-z*ce,(x*sa+y*ca)*ce-z*se];
  const space=points.map(p=>p.slice(1));
  const bounds=(set,i)=>{
    const a=set.map(p=>p[i]);return [Math.min(...a),Math.max(...a)];
  };
  const raw=space.map(rotate);
  const [x0,x1]=bounds(raw,0),[y0,y1]=bounds(raw,1);
  const [xmin,xmax]=bounds(space,0),[ymin,ymax]=bounds(space,1),[zmin,zmax]=bounds(space,2);
  const span=Math.max(xmax-xmin,ymax-ymin,zmax-zmin,1);
  const scale=Math.min((w-(small?85:158))/Math.max(x1-x0,1),(h-(small?92:110))/Math.max(y1-y0,1),Math.min(w,h)*2/span);
  const project=v=>{
    const [x,y,d]=rotate(v);return [w/2+(x-(x0+x1)/2)*scale,h*.49+(y-(y0+y1)/2)*scale,d];};
  const pts=space.map(project);
  const stroke=(p,q,color,width=1,dash=[])=>{
    c.beginPath();c.moveTo(...p.slice(0,2));c.lineTo(...q.slice(0,2));
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  };
  const label=(x,y,s,color,font=12,align='center')=>{
    c.font='600 '+font+'px "Segoe UI","Microsoft YaHei",sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='white';
    c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y);
  };
  const dot=([x,y],r,color)=>{
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
    c.strokeStyle='white';c.lineWidth=1.7;c.stroke();
  };
  const grid=[.5,1,2,5,10,20,50].find(v=>v>=span/9)||50;
  const floor=zmin-span*.085;
  const left=Math.floor(xmin/grid)-1,right=Math.ceil(xmax/grid)+1;
  const low=Math.floor(ymin/grid)-1,high=Math.ceil(ymax/grid)+1;
  c.lineCap='round';
  for(let i=left;i<=right;i++)stroke(project([i*grid,low*grid,floor]),
    project([i*grid,high*grid,floor]),i===0?'#b0cbdb':'#deebf3');
  for(let j=low;j<=high;j++)stroke(project([left*grid,j*grid,floor]),
    project([right*grid,j*grid,floor]),j===0?'#b0cbdb':'#deebf3');
  const shadow=space.map(([x,y])=>project([x,y,floor]));
  c.beginPath();shadow.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle='#496d871f';c.lineWidth=small?5:7;c.lineJoin='round';c.stroke();
  for(const i of [0,40,80,120])stroke(pts[i],shadow[i],'#86a7b9',1,[3,4]);

  // Paint the farther intervals first and shade each tube across its normal.
  const stops=[['#05537d','#0b87c5','#81d6ff','#179cd9','#086798'],
    ['#ae6104','#e69918','#ffdf7e','#f1b230','#ae6906'],
    ['#691535','#a63158','#ec97b5','#bc4068','#7e1f40']];
  const radius=small?4.7:6.4;
  const parts=pts.slice(1).map((p,i)=>({i,z:(p[2]+pts[i][2])/2})).sort((a,b)=>b.z-a.z);
  for(const {i} of parts){
    const p=pts[i],q=pts[i+1],dx=q[0]-p[0],dy=q[1]-p[1];
    const len=Math.hypot(dx,dy)||1,nx=-dy*radius/len,ny=dx*radius/len;
    const g=c.createLinearGradient(p[0]-nx,p[1]-ny,p[0]+nx,p[1]+ny);
    const palette=stops[Math.floor(i/40)];
    const reversed=nx*.42+ny<0;
    [0,.22,.44,.74,1].forEach((v,k)=>g.addColorStop(reversed?1-v:v,palette[k]));
    c.globalAlpha=i<step?1:.23;stroke(p,q,g,radius*2);
  }
  c.globalAlpha=1;
  for(const i of [40,80])dot(pts[i],3.3,'#415e75');
  const pointName=(i,name,sign)=>{
    const [x,y]=pts[i],dx=x<w/2?-1:1;
    const lx=clamp(x+dx*22,23,w-23),ly=clamp(y+sign*22,12,h-12);
    stroke([x,y],[lx,ly],muted,1);label(lx,ly,name,ink,12);
  };
  pointName(0,t('Base','起点'),1);
  if(!frameOn||step!==120)pointName(120,t('Tip','末端'),-1);
  dot(pts[0],radius,ink);dot(pts[120],radius,wine);
  function vector(p,v,size,color,name){
    const [u,b]=rotate(v),dx=u*size,dy=b*size;
    const end=[p[0]+dx,p[1]+dy],a=Math.atan2(dy,dx);
    stroke(p,end,color,2.1);
    if(Math.hypot(dx,dy)>7)for(const d of [-.46,.46])
      stroke(end,[end[0]-6*Math.cos(a+d),end[1]-6*Math.sin(a+d)],color,2);
    label(clamp(end[0]+10*Math.cos(a),8,w-9),clamp(end[1]+10*Math.sin(a),9,h-9),name,color,12);
  }
  const p=pts[step];
  if(frameOn)frames[step].forEach((v,i)=>vector(p,v,small?31:43,[blue,wine,'#ac6700'][i],'TNB'[i]));
  if(step!==120||frameOn)dot(p,radius+1.1,ink);
  const compass=[small?42:54,h-(small?42:48)];
  [[1,0,0],[0,1,0],[0,0,1]].forEach((v,i)=>vector(compass,v,small?21:27,[blue,wine,'#ad7200'][i],'xyz'[i]));
  dot(compass,2.7,ink);
  label(w-7,h-12,t('Grid ','网格 ')+grid+' mm',muted,11,'right');
}
function connectCamera(){
  const box=el('bench');
  let grab=null;
  const orbit=(yaw,pitch)=>{
    state.yaw=Number((((yaw%360)+360)%360).toFixed(1));
    state.pitch=Number(clamp(pitch,-80,88).toFixed(1));draw();
  };
  box.onpointerdown=e=>{
    box.setPointerCapture(e.pointerId);
    grab=[e.clientX,e.clientY,state.yaw,state.pitch];
  };
  box.onpointermove=e=>{
    if(!grab||!box.hasPointerCapture(e.pointerId))return;
    orbit(grab[2]+(e.clientX-grab[0])*.52,grab[3]+(e.clientY-grab[1])*.42);
  };
  box.onlostpointercapture=()=>{grab=null;};
  box.onkeydown=e=>{
    const dir={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key];
    if(dir){e.preventDefault();orbit(state.yaw+dir[0],state.pitch+dir[1]);}
  };
  box.ondblclick=()=>orbit(defaults.yaw,defaults.pitch);
}
