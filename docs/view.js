'use strict';
const L=10*Math.PI;
const defaults={l1:L,k1:.05,t1:0,l2:L,k2:.05,t2:0,l3:L,k3:.03,t3:.04,
  seg:3,yaw:33,pitch:43,step:120,side:0,preset:0};
let state={...defaults,seg:Math.round(param('seg',3,1,3)),yaw:param('yaw',33,0,360),
  pitch:param('pitch',43,-80,88),step:Math.round(param('step',120,0,120)),
  side:Math.round(param('side',0,0,1)),preset:Math.round(param('preset',0,0,3))};
const ids=[1,2,3],colors=[blue,gold,wine];
for(const i of ids){
  state['l'+i]=param('l'+i,L,5,80);
  state['k'+i]=param('k'+i,defaults['k'+i],0,.1);
  state['t'+i]=state['k'+i]?param('t'+i,defaults['t'+i],-.1,.1):0;
}
let model,chart,playing=0;
const segments=()=>ids.map(i=>[state['l'+i],state['k'+i],state['t'+i]]);
function init(){
  pause();
  el('title').textContent=t('3D curve reconstruction','三维曲线重建');
  startLab(true);
  el('summary').textContent=t('Vary the curvature and torsion of three segments. Drag the curve to see where the fiber ends.','逐段调整曲率和挠率，拖动旋转三维视图，观察光纤末端的位置。');
  el('traceTitle').textContent=t('Fiber shape','光纤形状');
  el('wide').textContent=t('Curve','曲线');
  el('near').textContent=t('Frenet frame','随动标架');
  el('bench').setAttribute('aria-label',t('Drag or use the arrow keys to rotate the 3D curve.','拖动或按方向键旋转三维曲线。'));
  el('adjust').textContent=t('Segment editor','曲段参数');
  el('key').innerHTML=legend(...ids.map(i=>[colors[i-1],t('Segment ','第 ')+i+t('',' 段')]));
  el('note').textContent=t('Drag to rotate · Double-click to recenter','拖动旋转 · 双击复位视角');
  el('chart1').textContent=t('Position along the fiber','沿弧长的位置');
  el('key1').innerHTML=legend([blue,'x'],[wine,'y'],['#ad7200','z']);
  el('chart2').textContent=t('Projection','正交投影');
  el('key2').innerHTML='<select id="plane" aria-label="'+t('Projection','投影平面')+'"><option value="0">'+t('Top · xy','俯视 · xy')+'</option><option value="1">'+t('Side · xz','侧视 · xz')+'</option></select>';
  el('plane').value=state.side;
  el('plane').onchange=e=>{state.side=+e.target.value;projection();};
  el('model').innerHTML='<p>'+t('The initial tangent T, normal N and binormal B follow +x, +y and +z. Each segment has constant curvature and torsion. The solver integrates its Frenet–Serret frame in closed form and passes the end pose to the next segment. A straight segment keeps the previous frame.','初始切向量 T、法向量 N 和副法向量 B 分别沿 x、y、z 正方向。每段曲率与挠率恒定，以 Frenet–Serret 方程的闭式解传递位置和标架。直线段沿用上一段的标架。')+'</p><p>'+
    t('The shaded tube shows a centerline with an illustrative thickness. The grid lies below the lowest point. Torsion describes centerline geometry, not material twist. The example assumes known inputs and does not infer them from measured strain. The CSV contains 40 intervals per segment and the origin.','三维图的管径仅用于显示中心线，网格在曲线最低点下方。挠率描述中心线的空间几何，与材料扭转量有区别。本例从给定参数正向重建，不从应变反演。CSV 每段取 40 个间隔，包含起点。')+'</p>';
  el('first').innerHTML='<div class="input-title"><label for="shape">'+t('Example','示例')+'</label><select id="shape">'+
    [t('Two bends + lift','双弧抬升'),t('Helix','圆柱螺线'),t('Reverse torsion','反向挠率'),t('Custom','自定义')].map((s,i)=>'<option value="'+i+'" '+(i===3?'disabled':'')+'>'+s+'</option>').join('')+'</select></div><div class="presets">'+
    ids.map(i=>'<button id="seg'+i+'"><i class="dot" style="--c:'+colors[i-1]+'"></i>'+t('Part '+i,'第 '+i+' 段')+'</button>').join('')+'</div>';
  el('shape').onchange=e=>preset(+e.target.value);
  for(const i of ids)el('seg'+i).onclick=()=>{state.seg=i;controls();};
  control('second','length',t('Length','段长'),5,80,.001);
  control('third','curvature',t('Curvature κ','曲率 κ'),0,.1,.001);
  control('fourth','torsion',t('Torsion τ','挠率 τ'),-.1,.1,.001);
  el('run').onclick=()=>playing?pause():play();
  el('csv').onclick=()=>download('centerline','s,x,y,z',model.points.map(p=>p.map(v=>v.toPrecision(15))));
  chartInput(r=>{pause();probe(chart.pick(r));});
  render();
}
function preset(i){
  pause();
  const examples=[[[L,.05,0],[L,.05,0],[L,.03,.04]],[[56,.07,.027],[56,.07,.027],[56,.07,.027]],
    [[32,.05,.032],[34,.047,-.075],[42,.042,.055]]];
  examples[i].forEach(([l,k,t],j)=>{const n=j+1;state['l'+n]=l;state['k'+n]=k;state['t'+n]=t;});
  state.step=120;state.preset=i;render();
}
function controls(){
  const i=state.seg,l=state['l'+i],k=state['k'+i],tau=state['t'+i];
  el('shape').value=state.preset;
  ids.forEach(n=>el('seg'+n).setAttribute('aria-pressed',i===n));
  read('length',l,l.toFixed(3)+' mm');
  read('curvature',k,k.toFixed(3)+' mm⁻¹');
  read('torsion',tau,signed(tau,3)+' mm⁻¹');
  el('torsion').disabled=!k;
  el('torsionOut').textContent=k?signed(tau,3)+' mm⁻¹':t('Straight segment','直线段');
}
function change(id,v){
  pause();
  const key={length:'l',curvature:'k',torsion:'t'}[id]+state.seg;
  state[key]=v;
  if(!state['k'+state.seg])state['t'+state.seg]=0;
  state.step=120;state.preset=3;render();
}
function pause(){
  cancelAnimationFrame(playing);playing=0;
  el('run').innerHTML=icon('play')+t('Trace the curve','播放重建过程');
}
function play(){
  if(state.step===120){state.step=0;refresh();}
  const total=model.points[120][0];
  const start=performance.now()-model.points[state.step][0]/total*8500;
  el('run').innerHTML=icon('pause')+t('Pause','暂停播放');
  function tick(now){
    const a=clamp((now-start)/8500,0,1);
    probe(total*a);
    if(a<1)playing=requestAnimationFrame(tick);else pause();
  }
  playing=requestAnimationFrame(tick);
}
function probe(s){
  let best=0;
  for(let i=1;i<=120;i++)if(Math.abs(model.points[i][0]-s)<Math.abs(model.points[best][0]-s))best=i;
  if(state.step!==best){state.step=best;refresh();}
}
function draw(){drawCurve(el('scene'),model,state,near,state.step);}
function refresh(){
  draw();
  const [s,x,y,z]=model.points[state.step];
  const fmt=v=>Math.abs(v)<.0005?'0.000':v.toFixed(3).replace('-','−');
  el('readings').innerHTML=metric(t('Arc length','弧长'),s.toFixed(2),'mm')+
    metric('x',fmt(x),'mm','blue')+metric('y',fmt(y),'mm')+metric('z',fmt(z),'mm','wine');
  const {w,h,top,bottom,art}=chart;
  const a=chart.x(s);
  plot('interactive',w,h,art+line(a,top,a,bottom,ink,1,'4 3')+
    [x,y,z].map((v,j)=>circle(a,chart.y(v),4,[blue,wine,'#ad7200'][j],'white',1.4)).join(''));
  el('caption1').textContent=t('Drag on the graph to move the tracking point. The dashed lines mark the segment boundaries.','在图上拖动可沿光纤移动观察点。浅色虚线标出曲段分界。');
  projection();
}
function projection(){
  const w=mobile?400:500,h=240,ycol=state.side?3:2;
  const xs=model.points.map(p=>p[1]),ys=model.points.map(p=>p[ycol]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const scale=Math.min((w-88)/Math.max(.001,x1-x0),174/Math.max(.001,y1-y0));
  const sx=v=>w/2+scale*(v-(x0+x1)/2),sy=v=>111-scale*(v-(y0+y1)/2);
  let art=line(15,sy(0),w-17,sy(0),'#aac2d2',1,'4 4')+line(sx(0),9,sx(0),204,'#aac2d2',1,'4 4');
  const length=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,40,50,100].filter(v=>v*scale<w*.24).at(-1)||.01;
  const edge=w-30;
  art+=line(edge-length*scale,221,edge,221,ink,2.2)+txt(edge-length*scale-8,225,length+' mm',ink,'end',13);
  art+=txt(15,224,state.side?'x →    z ↑':'x →    y ↑',muted,'start',13);
  const xy=model.points.map(p=>[sx(p[1]),sy(p[ycol])]);
  for(let i=0;i<3;i++)art+=path(xy.slice(i*40,i*40+41),colors[i],4.5);
  for(const i of [0,40,80,120])art+=circle(...xy[i],4,'white',ink,1.3);
  art+=circle(...xy[state.step],5,ink,'white',1.4);
  plot('detail',w,h,art);
  const v=model.frames[state.step][0].map(v=>(Math.abs(v)<.0005?0:v).toFixed(3)).join(', ');
  el('caption2').textContent=t('Unit tangent at the tracking point','当前观察点的单位切向量')+'  T = ('+v+')';
}
function render(){
  viewSwitch();controls();model=Fiber.solve(segments(),40);
  const length=model.points[120][0];
  const a=model.points.flatMap(p=>p.slice(1));
  const span=Math.max(...a)-Math.min(...a);
  const raw=span/4,order=10**Math.floor(Math.log10(raw));
  const d=([1,2,2.5,5,10].find(n=>n*order>=raw)||10)*order;
  const first=Math.floor(Math.min(...a)/d),last=Math.ceil(Math.max(...a)/d);
  const ticks=Array.from({length:last-first+1},(_,i)=>Number(((first+i)*d).toPrecision(5)));
  chart=axes(0,length,ticks[0],ticks.at(-1),[0,1,2,3,4].map(n=>Number((length*n/4).toFixed(1))),ticks,
    t('Arc length (mm)','弧长 (mm)'),t('Position (mm)','坐标 (mm)'));
  for(const j of [40,80]){
    const x=chart.x(model.points[j][0]);
    chart.art+=line(x,chart.top,x,chart.bottom,'#81a4b9',1.3,'3 4');
  }
  [blue,wine,'#ad7200'].forEach((color,j)=>{
    chart.art+=path(model.points.map(p=>[chart.x(p[0]),chart.y(p[j+1])]),color,2.25);
  });
  refresh();
}
init();
connectCamera();
new ResizeObserver(draw).observe(el('bench'));
