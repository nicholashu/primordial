const refreshers=new WeakMap();
export function refreshGameSelect(select){refreshers.get(select)?.();}
export function installGameSelects(doc){
 for(const select of doc.querySelectorAll('select')){
  if(refreshers.has(select))continue;
  const el=(tag,cls)=>Object.assign(doc.createElement(tag),{className:cls});
  const wrapper=el('div','game-choice'),trigger=el('button','game-choice-trigger'),list=el('div','game-choice-options');
  const label=select.getAttribute('aria-label')||Array.from(select.labels??[]).map(l=>l.textContent.trim()).join(' ')||'Choose an option';
  select.hidden=true;select.after(wrapper);wrapper.append(trigger,list);
  trigger.type='button';list.hidden=true;list.id=select.id+'-choices';
  const topLayer=typeof list.showPopover==='function';
  if(topLayer)list.setAttribute('popover','manual');
  trigger.setAttribute('aria-controls',list.id);
  trigger.setAttribute('aria-expanded','false');
  list.setAttribute('role','group');list.setAttribute('aria-label',label);
  const buttons=()=>[...list.querySelectorAll('button:not(:disabled)')];
  function position(){
   const a=trigger.getBoundingClientRect(),view=doc.documentElement,pad=8;
   if(a.bottom<0||a.top>view.clientHeight){close();return;}
   const width=Math.min(Math.max(a.width,152),view.clientWidth-pad*2),below=view.clientHeight-a.bottom-5-pad,above=a.top-5-pad;
   const want=Math.min(224,list.scrollHeight+2),up=below<Math.min(want,130)&&above>below;
   const height=Math.min(want,Math.max(44,up?above:below));
   Object.assign(list.style,{left:Math.max(pad,Math.min(a.left,view.clientWidth-pad-width))+'px',
    top:Math.max(pad,up?a.top-5-height:a.bottom+5)+'px',width:width+'px',maxHeight:height+'px'});
  }
  function reflow(e){if(!list.hidden&&e.target!==list)position();}
  function close(restore=false){
   if(list.hidden)return;
   if(topLayer)list.hidePopover();
   list.hidden=true;trigger.setAttribute('aria-expanded','false');
   doc.removeEventListener('scroll',reflow,true);
   doc.defaultView.removeEventListener('resize',reflow);
   if(restore)trigger.focus();
  }
  function refresh(){
   const value=select.selectedOptions[0]?.label??'None';
   trigger.textContent=value;trigger.setAttribute('aria-label',label+': '+value);
   trigger.disabled=select.disabled||!Array.from(select.options).some(o=>!o.disabled);
   if(trigger.disabled&&!list.hidden)close();
   if(!list.hidden)for(const b of buttons())b.setAttribute('aria-pressed',String(Number(b.dataset.option)===select.selectedIndex));
  }
  function open(direction=0){
   if(trigger.disabled)return;
   list.replaceChildren(...Array.from(select.options,(option,i)=>{
    const b=el('button','game-choice-option');b.type='button';b.textContent=option.label;
    b.dataset.option=i;b.disabled=option.disabled;
    b.setAttribute('aria-pressed',String(i===select.selectedIndex));
    b.addEventListener('click',()=>{
     if(select.selectedIndex!==i){select.selectedIndex=i;select.dispatchEvent(new Event('change',{bubbles:true}));}
     refresh();close(true);
    });
    return b;
   }));
   list.hidden=false;
   if(topLayer)list.showPopover();
   position();if(list.hidden)return;
   doc.addEventListener('scroll',reflow,true);doc.defaultView.addEventListener('resize',reflow);
   trigger.setAttribute('aria-expanded','true');
   const rows=buttons(),selected=rows.findIndex(b=>Number(b.dataset.option)===select.selectedIndex);
   rows[selected<0?(direction<0?rows.length-1:0):selected]?.focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>list.hidden?open():close(true));
  wrapper.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close(true);return;}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   e.preventDefault();const direction=e.key==='ArrowUp'?-1:1;
   if(list.hidden){open(direction);return;}
   const rows=buttons(),i=rows.indexOf(doc.activeElement);
   rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+direction+rows.length)%rows.length]?.focus();
  });
  wrapper.addEventListener('focusout',e=>{if(!wrapper.contains(e.relatedTarget))close();});
  doc.addEventListener('pointerdown',e=>{if(!wrapper.contains(e.target))close();});
  select.addEventListener('change',refresh);
  if(select.labels?.length)for(const l of select.labels)l.addEventListener('click',e=>{if(!wrapper.contains(e.target)){e.preventDefault();trigger.focus();}});
  new MutationObserver(records=>{if(!list.hidden&&records.some(r=>r.type==='childList'))close();refresh();}).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','label']});
  refreshers.set(select,refresh);refresh();
 }
}
