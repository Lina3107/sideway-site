const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../form.js'),'utf8');
function fixture({valid=true,protocol='https:'}={}){
 const status={dataset:{},getBoundingClientRect:()=>({top:200,bottom:230}),scrollIntoView(){this.scrolled=true}};
 const button={handlers:{},addEventListener(t,fn){this.handlers[t]=fn}};
 const fields={name:{value:'Test'},email:{value:'test@example.invalid'},data_consent:{checked:true}};
 let requests=0,saved=0,events=0;
 const form={elements:{namedItem:n=>fields[n]},reportValidity:()=>valid,handlers:{},
 querySelector:s=>s==='input:invalid'?form.invalidField:s==='.early-access-submit'?button:status,
 addEventListener(t,fn){this.handlers[t]=fn},reset(){this.resetDone=true}};
 const window={location:{protocol},innerHeight:800,requestAnimationFrame:fn=>fn(),matchMedia:()=>({matches:false}),dispatchEvent(){events++}};
 vm.runInNewContext(code,{document:{querySelector:s=>s==='.header'?null:form},window,
 fetch(){requests++;throw Error('Demo must never send a request')},localStorage:{setItem(){saved++}}});
 return{status,button,fields,form,window,get requests(){return requests},get saved(){return saved},get events(){return events},click:()=>button.handlers.click({preventDefault(){}})};
}
test('valid input shows confirmation immediately without network, storage or analytics events',()=>{
 const p=fixture();p.click();assert.equal(p.status.hidden,false);assert.equal(p.status.dataset.state,'demo');assert.ok(p.status.textContent.length>0);assert.equal(p.form.resetDone,true);assert.equal(p.requests,0);assert.equal(p.saved,0);assert.equal(p.events,0);
});
test('demo works from local files as well as a published page',()=>{
 const p=fixture({protocol:'file:'});p.click();assert.equal(p.status.dataset.state,'demo');assert.equal(p.requests,0);
});
test('unchecked consent and missing values do not produce a confirmation',()=>{
 const p=fixture();p.fields.data_consent.checked=false;p.click();assert.equal(p.status.dataset.state,undefined);assert.equal(p.form.resetDone,undefined);
 const empty=fixture();empty.fields.name.value='   ';empty.click();assert.equal(empty.status.dataset.state,undefined);assert.equal(empty.requests,0);
});
test('invalid fields retain validation; result outside the viewport is scrolled into view',()=>{
 const p=fixture({valid:false});p.click();assert.equal(p.form.resetDone,undefined);
 const field={name:'email',validity:{typeMismatch:true},focus(){this.focused=true}};p.form.invalidField=field;p.form.handlers.invalid({target:field});assert.equal(field.focused,true);assert.equal(p.status.hidden,false);
 const below=fixture();below.status.getBoundingClientRect=()=>({top:900,bottom:930});below.click();assert.equal(below.status.scrolled,true);
});
test('Enter displays the same confirmation, without submitting to a backend',()=>{
 const p=fixture();p.form.handlers.keydown({key:'Enter',target:{matches:()=>true},preventDefault(){}});assert.equal(p.status.dataset.state,'demo');assert.equal(p.requests,0);
});
test('markup has no external action and the button cannot submit without JavaScript',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.doesNotMatch(html,/formsubmit\.co|linalina2007@inbox\.ru/);
 assert.match(html,/<form class="early-access-form[^\"]*">/);
 assert.match(html,/<button class="oval early-access-submit[^>]+type="button">/);
});
