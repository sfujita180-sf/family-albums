// Japanese by default; the choice is remembered on each device.
const LANG=(()=>{try{return localStorage.getItem('lang')}catch(e){}})()==='en'?'en':'ja',EN=LANG==='en',T=(ja,en)=>EN?en:ja;
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
if(EN){document.documentElement.lang='en';
  for(const e of document.querySelectorAll('[data-en]'))e.textContent=e.dataset.en;
  for(const e of document.querySelectorAll('[data-en-label]'))e.setAttribute('aria-label',e.dataset.enLabel);
  for(const e of document.querySelectorAll('[data-en-ph]'))e.placeholder=e.dataset.enPh}
for(const b of document.querySelectorAll('.lang')){b.textContent=EN?'日本語':'English';b.onclick=()=>{try{localStorage.setItem('lang',EN?'ja':'en')}catch(e){}location.reload()}}
