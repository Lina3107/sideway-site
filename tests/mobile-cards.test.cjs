const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../mobile-cards.js'),'utf8');
function fixture({mobile=true,reduced=false,progress=null}={}){
 const style=()=>({values:{},setProperty(k,v){this.values[k]=v},removeProperty(k){delete this.values[k]}});
 const cards=Array.from({length:3},()=>({style:style(),offsetWidth:280,inert:false,attrs:{'aria-pressed':'false'},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}}));
 const grid={style:style(),querySelectorAll:()=>cards},pin={clientHeight:600};
 const listeners={},classes=new Set(),pending=new Map();let nextId=0,time=0,measurements=0;
 const window={innerWidth:390,scrollY:progress===null?0:1936+progress*600,addEventListener:(k,fn)=>listeners[k]=fn};
 const track={querySelector:s=>s==='.mobile-card-pin'?pin:grid,getBoundingClientRect:()=>{measurements++;return{top:2000-window.scrollY}}};
 const mq={matches:mobile,addEventListener(k,fn){this.change=fn}},rm={matches:reduced,addEventListener(k,fn){this.change=fn}};
 window.matchMedia=s=>s.includes('max-width')?mq:rm;
 const document={documentElement:{classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},querySelector:s=>s==='.mobile-card-track'?track:{offsetHeight:64}};
 vm.runInNewContext(code,{document,window,getComputedStyle:()=>({columnGap:'24px'}),requestAnimationFrame:fn=>{const id=++nextId;pending.set(id,fn);return id},cancelAnimationFrame:id=>pending.delete(id)});
 function drain(){let frames=0;while(pending.size){assert.ok(frames++<300,'animation must settle');const [id,fn]=pending.entries().next().value;pending.delete(id);time+=16.67;fn(time)}}
 return{cards,grid,classes,mq,rm,window,listeners,pending,get measurements(){return measurements},scroll:p=>{window.scrollY=1936+p*600;listeners.scroll();drain()}};
}
const alpha=(p,i)=>Number(p.cards[i].style.values['--mobile-card-photo']);
const shift=p=>parseFloat(p.grid.style.values['--mobile-cards-shift']);
test('mobile starts on the first numbered face with offscreen buttons inert',()=>{
 const p=fixture();assert.equal(p.classes.has('mobile-cards-active'),true);assert.equal(shift(p),0);assert.equal(alpha(p,0),0);assert.equal(p.cards[0].inert,false);assert.equal(p.cards[1].inert,true);
});
test('scroll reveals face one, slides right to face two, then repeats for face three',()=>{
 const p=fixture();p.scroll(.8);assert.equal(alpha(p,0),1);assert.equal(shift(p),0);assert.equal(alpha(p,1),0);
 p.scroll(1.25);assert.ok(shift(p)<0&&shift(p)>-304);
 p.scroll(1.6);assert.equal(shift(p),-304);assert.equal(alpha(p,1),0);
 p.scroll(2.4);assert.equal(alpha(p,1),1);assert.equal(alpha(p,2),0);
 p.scroll(3.1);assert.equal(shift(p),-608);assert.equal(alpha(p,2),0);
 p.scroll(3.9);assert.equal(alpha(p,2),1);assert.equal(p.cards[2].inert,false);assert.equal(p.pending.size,0);
});
test('backward scrolling reverses deterministically without changing layout',()=>{
 const p=fixture();p.scroll(3.9);p.scroll(.1);assert.equal(shift(p),0);assert.equal(alpha(p,0),0);assert.equal(p.cards[0].inert,false);
});
test('restoring the page mid-sequence paints the correct scene immediately',()=>{
 const p=fixture({progress:2.4});assert.equal(shift(p),-304);assert.equal(alpha(p,1),1);
});
test('desktop and reduced-motion modes keep the original layout and accessible cards',()=>{
 for(const options of [{mobile:false},{reduced:true}]){const p=fixture(options);assert.equal(p.classes.has('mobile-cards-active'),false);p.cards.forEach(c=>assert.equal(c.inert,false));assert.equal(p.pending.size,0)}
 const p=fixture();p.scroll(2.4);p.mq.matches=false;p.mq.change();assert.equal(p.classes.has('mobile-cards-active'),false);p.cards.forEach(c=>assert.equal(c.inert,false));assert.equal(p.grid.style.values['--mobile-cards-shift'],undefined);
});
test('keyboard/browser chrome height changes do not remeasure or reset the scene',()=>{
 const p=fixture();p.scroll(2.4);const count=p.measurements;p.listeners.resize();assert.equal(p.measurements,count);assert.equal(shift(p),-304);
});
