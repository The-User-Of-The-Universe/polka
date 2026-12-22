const langs=document.querySelector('.lang');
document.addEventListener('click',e=>{if(!langs.contains(e.target))langs.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&langs.open){langs.open=false;langs.querySelector('summary').focus()}});
const control=document.querySelector('.switch');
if(control){
  const files=['cycling','ca-banff','ski','ca-quebec'];
  const photo=document.querySelector('.view');
  let current=0;
  control.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
    current=(current+(i?1:-1)+files.length)%files.length;
    photo.src=new URL(files[current]+'.webp',photo.src);
    control.querySelector('span').textContent=control.dataset[current%2?'ca':'ch']+' · '+(current+1)+' / '+files.length;
  });
}