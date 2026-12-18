const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname, '../form.js'), 'utf8');
function fixture({ data = {success:'true'}, ok = true, failure = false, protocol = 'https:', valid = true, deferred = false } = {}) {
 let finish;
 const button = { textContent:'Отправить' }, status = {getBoundingClientRect:()=>({top:200,bottom:230}),scrollIntoView(){this.scrolled=true}}, events = [], requests = [];
 const fields = {name:{value:'Test'},email:{value:'test@example.test'},data_consent:{checked:true}};
 const form = {action:'https://formsubmit.co/receiver@example.test',elements:{namedItem:n=>fields[n]},reportValidity:()=>valid,
  querySelector:s=>s==='input:invalid'?form.invalidField:s.includes('submit')?button:status,setAttribute(){},addEventListener(t,fn){this[t]=fn},reset(){this.resetDone=true}};
 const window = { innerHeight:800, location:{protocol}, requestAnimationFrame:fn=>fn(), matchMedia:()=>({matches:false}), dispatchEvent:e=>events.push(e.type) };
 vm.runInNewContext(code,{document:{querySelector:s=>s==='.header'?null:form},window,Event,AbortController,setTimeout,clearTimeout,
  fetch: async(url,options)=>{requests.push({url,options});if(deferred)await new Promise(resolve=>{finish=resolve});if(failure)throw Error('offline');return{ok,json:async()=>data}}});
 return{button,status,form,events,requests,fields,finish:()=>finish(),submit:()=>form.submit({preventDefault(){}})};
}
test('confirmed backend acceptance resets form and signals success with no personal event data',async()=>{
 const p=fixture();await p.submit();assert.equal(p.requests.length,1);assert.match(p.requests[0].url,/\/ajax\//);
 assert.equal(p.form.resetDone,true);assert.deepEqual(p.events,['sideway:form-submitted']);assert.equal(p.button.disabled,false);
});
test('HTTP 200 success:false, activation errors, non-200, malformed responses and offline never signal success',async()=>{
 for(const options of [{data:{success:'false',message:'This form needs Activation'}},{data:{success:false}},{ok:false},{data:{}},{failure:true}]){
  const p=fixture(options);await p.submit();assert.deepEqual(p.events,[]);assert.equal(p.form.resetDone,undefined);assert.equal(p.button.disabled,false);assert.equal(p.status.hidden,false);
 }
});
test('invalid forms and local files make no requests',async()=>{
 for(const options of [{valid:false},{protocol:'file:'}]){const p=fixture(options);await p.submit();assert.equal(p.requests.length,0);}

});
test('parallel clicks do not submit twice',async()=>{const p=fixture();await Promise.all([p.submit(),p.submit()]);assert.equal(p.requests.length,1);});

test('unchecked personal-data consent blocks sending even if submit is triggered directly',async()=>{const p=fixture();p.fields.data_consent.checked=false;await p.submit();assert.equal(p.requests.length,0);assert.deepEqual(p.events,[]);});

test('loading feedback is visible immediately and brought into the viewport while request is pending',async()=>{
 const p=fixture({deferred:true});p.status.getBoundingClientRect=()=>({top:900,bottom:930});
 const pending=p.submit();assert.equal(p.status.hidden,false);assert.equal(p.button.disabled,true);assert.equal(p.status.scrolled,true);assert.ok(p.status.textContent.length>0);
 p.finish();await pending;assert.equal(p.button.disabled,false);assert.deepEqual(p.events,['sideway:form-submitted']);
});
test('invalid input produces an inline explanation without sending a request',()=>{
 const p=fixture();const field={name:'email',validity:{typeMismatch:true},focus(){this.focused=true}};p.form.invalidField=field;
 p.form.invalid({target:field});assert.equal(field.focused,true);assert.equal(p.status.hidden,false);assert.ok(p.status.textContent.length>0);assert.equal(p.requests.length,0);
});

test('valid submission works without any hidden anti-spam field',async()=>{
 const p=fixture();assert.equal(p.fields._honey,undefined);await p.submit();assert.equal(p.requests.length,1);assert.deepEqual(p.events,['sideway:form-submitted']);
});
