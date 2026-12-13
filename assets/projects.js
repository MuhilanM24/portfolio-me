// The public page uses the native modal focus trap. The editor keeps focus on its inputs.
export function bindProjects(doc,preview=false){
  for(const card of doc.querySelectorAll('#projects article')){
    const trigger=card.querySelector('.show-project');
    const panel=doc.getElementById(trigger.getAttribute('aria-controls'));
    const close=panel.querySelector('.close-project');
    card.addEventListener('click',e=>{
      if(e.target.closest('a')||panel.open)return;
      const selection=doc.getSelection();
      if(!e.target.closest('button')&&selection&&!selection.isCollapsed&&card.contains(selection.anchorNode))return;
      if(preview)panel.open=true;
      else{
        trigger.focus({preventScroll:true});
        panel.showModal();
        close.focus({preventScroll:true});
      }
      panel.querySelector('.project-content').scrollTop=0;
    });
    close.onclick=()=>panel.close();
    panel.addEventListener('click',e=>{
      if(e.target!==panel)return;
      const rect=panel.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)panel.close();
    });
    if(!preview)panel.addEventListener('close',()=>trigger.focus({preventScroll:true}));
  }
}
if(document.body.classList.contains('portfolio'))bindProjects(document);
