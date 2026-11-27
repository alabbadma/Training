document.addEventListener('click',e=>{
 const control=e.target.closest('button,a.btn,summary,#save');
 if(!control)return;
 control.animate([{transform:'translateY(2px)',filter:'brightness(.78)'},{transform:'translateY(0)',filter:'brightness(1)'}],{duration:280});
},true);
