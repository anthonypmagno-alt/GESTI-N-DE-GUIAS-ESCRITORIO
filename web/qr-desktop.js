import {matrizQrDetalle} from "./detalle-pdv-deps.js";
// API compatible with the QRCode constructor used by Gestión. Render locally, no CDN.
function QRCode(el, opts) {
  if(typeof opts === "string") opts={text:opts};
  if(typeof el === "string") el=document.getElementById(el);
  const matrix=matrizQrDetalle(String(opts?.text||"")), size=matrix.size, quiet=4;
  const canvas=document.createElement("canvas"),w=Number(opts?.width)||220,h=Number(opts?.height)||220;
  canvas.width=w;canvas.height=h;canvas.style.display="block";canvas.style.margin="auto";
  const ctx=canvas.getContext("2d"), scale=Math.max(1,Math.floor(Math.min(w,h)/(size+quiet*2)));
  const x0=Math.floor((w-size*scale)/2),y0=Math.floor((h-size*scale)/2);
  ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.fillStyle="#000";
  for(let r=0;r<size;r++)for(let c=0;c<size;c++)if(matrix.get(r,c))ctx.fillRect(x0+c*scale,y0+r*scale,scale,scale);
  el.append(canvas);
}
QRCode.CorrectLevel={H:2};
window.QRCode=QRCode;
