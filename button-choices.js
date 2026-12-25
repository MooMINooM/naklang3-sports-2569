// Preserve native form values and validation while presenting every choice as a button.
const mounted=new WeakMap();
let installed=false,scheduled=false;
export function refreshButtonChoices(root=document){
 for(const select of root.querySelectorAll('select:not([data-native]):not([hidden]):not([multiple])')){
  let state=mounted.get(select);
  if(!state){
   const group=document.createElement('div');group.className='button-choices';group.setAttribute('role','group');
   group.dataset.choiceFor=select.id||select.name||'choice';
   const label=select.getAttribute('aria-label')||[...(select.closest('label')?.childNodes||[])].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||select.name;
   group.setAttribute('aria-label',label);select.insertAdjacentElement('afterend',group);
   select.classList.add('button-choice-source');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
   state={group,signature:''};mounted.set(select,state);
   group.addEventListener('click',event=>{
    const button=event.target.closest('[data-choice-value]');if(!button||button.disabled||select.disabled)return;
    event.preventDefault();event.stopPropagation();
    select.value=button.dataset.choiceValue;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
    if(select.isConnected)refreshButtonChoices(select.parentElement);
   });
   select.addEventListener('focus',()=>group.querySelector('[aria-pressed=true],button:not(:disabled)')?.focus());
   select.addEventListener('invalid',()=>{group.classList.add('choice-invalid');group.querySelector('button:not(:disabled)')?.focus();});
  }
  const options=[...select.options],signature=JSON.stringify([select.value,select.disabled,options.map(o=>[o.value,o.label,o.disabled,o.hidden])]);
  if(signature===state.signature)continue;
  state.signature=signature;state.group.classList.remove('choice-invalid');
  state.group.replaceChildren(...options.filter(o=>!o.hidden).map(option=>{
   const button=document.createElement('button');button.type='button';button.dataset.choiceValue=option.value;
   button.textContent=option.label;button.disabled=select.disabled||option.disabled;button.setAttribute('aria-pressed',String(option.value===select.value));return button;
  }));
 }
}
export function installButtonChoices(){
 if(installed||typeof document==='undefined')return;installed=true;
 const schedule=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;refreshButtonChoices();});};
 new MutationObserver(schedule).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','hidden','selected','value']});
 document.addEventListener('change',schedule);document.addEventListener('reset',()=>setTimeout(schedule,0));schedule();
}
installButtonChoices();
