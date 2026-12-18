const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname,'../menu.js'),'utf8');
function fixture(matches=true){
 function el(){return {handlers:{},attrs:{},addEventListener(t,fn){this.handlers[t]=fn},setAttribute(k,v){this.attrs[k]=v},focus(){this.focused=true}}}
 const header=el(),toggle=el(),nav=el(),doc=el(),classes=new Set();
 header.classList={add:n=>classes.add(n),toggle:(n,on)=>on?classes.add(n):classes.delete(n)};
 header.querySelector=s=>s==='.menu-toggle'?toggle:nav;
 header.contains=t=>[header,toggle,nav].includes(t);
 const mobile={matches,addEventListener(t,fn){this.change=fn}};
 vm.runInNewContext(code,{document:{querySelector:()=>header,addEventListener:doc.addEventListener.bind(doc)},window:{matchMedia:()=>mobile}});
 return{header,toggle,nav,doc,mobile,classes,click:()=>toggle.handlers.click()};
}
test('mobile starts closed, inaccessible to tabbing, with collapsed ARIA state',()=>{
 const p=fixture();assert.equal(p.nav.inert,true);assert.equal(p.toggle.attrs['aria-expanded'],'false');assert.equal(p.classes.has('menu-ready'),true);
});
test('burger opens and closes panel and updates ARIA state',()=>{
 const p=fixture();p.click();assert.equal(p.nav.inert,false);assert.equal(p.classes.has('menu-open'),true);assert.equal(p.toggle.attrs['aria-expanded'],'true');p.click();assert.equal(p.nav.inert,true);
});
test('choosing a link closes menu and restores focus',()=>{
 const p=fixture();p.click();p.nav.handlers.click({target:{closest:()=>({})}});assert.equal(p.nav.inert,true);assert.equal(p.toggle.focused,true);
});
test('Escape and outside click close menu without trapping focus',()=>{
 const p=fixture();p.click();p.doc.handlers.keydown({key:'Escape'});assert.equal(p.nav.inert,true);p.click();p.doc.handlers.click({target:{}});assert.equal(p.nav.inert,true);
});
test('desktop links stay accessible when resizing from an open mobile menu',()=>{
 const p=fixture();p.click();p.mobile.matches=false;p.mobile.change();assert.equal(p.nav.inert,false);assert.equal(p.classes.has('menu-open'),false);p.mobile.matches=true;p.mobile.change();assert.equal(p.nav.inert,true);
 const desktop=fixture(false);assert.equal(desktop.nav.inert,false);
});
