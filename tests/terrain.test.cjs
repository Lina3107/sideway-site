const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../script.js'),'utf8');
const measure=source.slice(source.indexOf('function measureTerrainLabels()'),source.indexOf('// Layout is read only'));
const svg=fs.readFileSync(path.join(__dirname,'../assets/features-terrain.svg'),'utf8');
const points=[...svg.matchAll(/[ML](\d+) (\d+)/g)].map(m=>({x:+m[1],y:+m[2]}));
const lengths=[0];
for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
const total=lengths.at(-1);
function pointAt(d){
 let i=1;while(i<lengths.length-1&&lengths[i]<d)i++;
 const t=(d-lengths[i-1])/(lengths[i]-lengths[i-1]);
 return{x:points[i-1].x+(points[i].x-points[i-1].x)*t,y:points[i-1].y+(points[i].y-points[i-1].y)*t};
}
for(const width of [320,390,430,700,768,1028,1440,1920]){
 test(`captions stay inside ${width}px viewport and clear the whole contour`,()=>{
  const height=width<=700?140:Math.max(150,Math.min(width*.175,280));
  const font=width<=700?Math.max(14,Math.min(width*.036,18)):Math.max(20,Math.min(width*.020833,40));
  const marker=width<=700?20:Math.max(20,Math.min(width*.023,36));
  const steps=[.141,.491,.825].map((x,i)=>{
   const label={offsetWidth:font*[4.2,5.2,5.8][i],offsetHeight:font,values:{}};
   label.style={setProperty:(key,val)=>label.values[key]=parseFloat(val)};
   return{offsetLeft:x*width,offsetTop:[31,88,128][i]*height/180,label,querySelector:()=>label};
  });
  vm.runInNewContext(measure+'measureTerrainLabels();',{featuresList:{clientWidth:width,clientHeight:height},terrainPath:{getTotalLength:()=>total,getPointAtLength:pointAt},featureSteps:steps,innerWidth:width,getComputedStyle:()=>({width:String(marker)})});
  steps.forEach((step,i)=>{
   const label=step.label,left=step.offsetLeft+label.values['--terrain-label-x'];
   const top=step.offsetTop+label.values['--terrain-label-y'],right=left+label.offsetWidth;
   assert.ok(left>=15.9&&right<=width-15.9);
   for(let j=0;j<=8000;j++){
    const p=pointAt(total*j/8000),x=p.x*width/1000,y=p.y*height/180;
    if(x>=left&&x<=right)assert.ok(i!==1?top-y>=14:y-(top+label.offsetHeight)>=14,`caption ${i} overlaps contour`);
   }
  });
 });
}
test('timeline is an inline continuous vector with non-scaling 2px stroke',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(html,/<svg class="terrain-line"/);
 assert.match(html,/stroke-width="2" vector-effect="non-scaling-stroke"/);
 assert.equal((html.match(/<li class="feature-row">/g)||[]).length,3);
});
