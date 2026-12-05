const M=0.12;
function poly(N){const rp=M*N/2,ro=rp+M,rr=rp-1.25*M,p=2*Math.PI/N,P=[];for(let k=0;k<N;k++){const a=k*p;for(const [r,d] of [[rr,-.27],[ro,-.13],[ro,.13],[rr,.27]])P.push([r*Math.cos(a+d*p),r*Math.sin(a+d*p)]);}return P}
function inside(P,x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!=(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
for(const [N1,N2] of [[16,28],[16,8],[16,40],[16,17]]){
  const P1=poly(N1),P2=poly(N2),cd=M*(N1+N2)/2,p2=2*Math.PI/N2;let worst=0;
  for(let s=0;s<80;s++){const th=s*0.037;
    const R1=P1.map(([x,y])=>[x*Math.cos(th)-y*Math.sin(th),x*Math.sin(th)+y*Math.cos(th)]);
    const r2=Math.PI-p2/2-th*N1/N2;
    const R2=P2.map(([x,y])=>[cd+x*Math.cos(r2)-y*Math.sin(r2),x*Math.sin(r2)+y*Math.cos(r2)]);
    let n=0;for(let i=0;i<R1.length;i++)if(inside(R2,R1[i][0],R1[i][1]))n++;
    // also sample points along driver tooth tips
    worst=Math.max(worst,n)}
  console.log(N1,N2,'max driver vertices inside driven:',worst);
}
