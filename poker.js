(function(){
  const R="AKQJT98765432",H=[];
  for(let i=0;i<13;i++)for(let j=0;j<13;j++)H.push(i==j?R[i]+R[j]:i<j?R[i]+R[j]+'s':R[j]+R[i]+'o');
  document.querySelectorAll('.grid').forEach(g=>{
    const s=g.dataset.r;
    g.innerHTML=H.map((h,k)=>`<div class="${s[k]}">${h}</div>`).join('');
  });
})();
