/* Orthographic view of a smooth sphere, shaded with the workbench's optical-angle samples. */
(() => {
  "use strict";

  const degrees = 180 / Math.PI;
  const maxPick = 80;
  const paletteSteps = 180; // one sample per half-degree
  const decode = Uint8Array.from({length:256}, (_,i) => i);
  const linear = Float32Array.from(decode, v => {
    const s = v / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  });
  const encodeSteps = 8192;
  const display = Uint8Array.from({length:encodeSteps + 1}, (_,i) => {
    const value = i / encodeSteps;
    const srgb = value <= .0031308 ? 12.92*value : 1.055*value**(1/2.4) - .055;
    return Math.round(255*srgb);
  });

  function bounded(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function softened(value, low, high) {
    const t = bounded((value-low)/(high-low),0,1);
    return t*t*(3-2*t);
  }

  function environment(x,y,z) {
    // A neutral studio surround, parameterized by the mirror direction.
    // Unit intensity along the horizontal meridian keeps the probe calibrated.
    const rx=2*x*z, ry=2*y*z, rz=2*z*z-1;
    const front=softened(rz,-.5,.35);
    const softbox=front * (1-softened(Math.abs(rx+.46),.22,.38))
                        * (1-softened(Math.abs(ry-.58),.14,.34));
    const edge=front * (1-softened(Math.abs(rx-.68),.035,.18))
                     * (1-softened(Math.abs(ry+.37),.20,.43));
    const surround=.44+.22*(1+ry)/2;
    const gain=surround+1.50*softbox+.84*edge;
    return 1+softened(Math.abs(ry),0,.48)*(gain-1);
  }

  function geometry(size) {
    const center=size/2, radius=size*.45, count=size*size;
    const lower=new Uint16Array(count), fraction=new Float32Array(count);
    const light=new Float32Array(count), coverage=new Uint8Array(count);
    for (let row=0;row<size;row++) {
      const y=(center-row-.5)/radius;
      for (let col=0;col<size;col++) {
        const x=(col+.5-center)/radius;
        const distance=Math.hypot(x,y);
        const alpha=bounded(radius*(1-distance)+.5,0,1);
        if (!alpha) continue;
        const p=row*size+col;
        const rho=Math.min(1,distance);
        const idx=Math.asin(rho)*degrees*2;
        lower[p]=Math.min(paletteSteps-1,Math.floor(idx));
        fraction[p]=idx-lower[p];
        light[p]=environment(x,y,Math.sqrt(Math.max(0,1-rho*rho)));
        coverage[p]=Math.round(255*alpha);
      }
    }
    return {size,center,radius,lower,fraction,light,coverage};
  }

  function makePixels(ctx, shape, sampleAtAngle) {
    const palette=new Float32Array(3*(paletteSteps+1));
    for (let i=0;i<=paletteSteps;i++) {
      const rgb=sampleAtAngle(Math.min(89.99,i/2));
      for (let channel=0;channel<3;channel++) palette[3*i+channel]=linear[rgb[channel]];
    }
    const {size,lower,fraction,light,coverage}=shape;
    const image=ctx.createImageData(size,size);
    const pixels=image.data;
    for (let p=0;p<coverage.length;p++) {
      const alpha=coverage[p];
      if (!alpha) continue;
      const lo=3*lower[p], t=fraction[p], gain=light[p]*encodeSteps;
      for (let channel=0;channel<3;channel++) {
        const a=palette[lo+channel], b=palette[lo+3+channel];
        pixels[4*p+channel]=display[bounded(Math.round((a+t*(b-a))*gain),0,encodeSteps)];
      }
      pixels[4*p+3]=alpha;
    }
    return image;
  }

  function create(canvas, onAngleFromUser) {
    let ctx;
    try {ctx=canvas.getContext("2d");} catch {ctx=null;}
    let shape=null, cachedImage=null, previousKey=null, probe=0;
    let active=false;
    if (!ctx) return {draw:()=>false, hide:()=>{}};

    function draw({sampleAtAngle,cacheKey,angle}) {
      const cssSize=Math.min(canvas.clientWidth||215,canvas.clientHeight||215);
      const scale=Math.min(globalThis.devicePixelRatio||1,1.65);
      const size=bounded(Math.round(cssSize*scale),96,400);
      if (shape?.size !== size) {
        canvas.width=size;canvas.height=size;
        shape=geometry(size);cachedImage=null;
      }
      if (!cachedImage || cacheKey!==previousKey) {
        cachedImage=makePixels(ctx,shape,sampleAtAngle);
        previousKey=cacheKey;
      }
      ctx.putImageData(cachedImage,0,0);
      probe=bounded(angle,0,maxPick);
      const {center,radius}=shape;
      const x=center+radius*Math.sin(probe/degrees);
      const pixelRatio=size/cssSize;
      ctx.beginPath();ctx.arc(x,center,3.4*pixelRatio,0,2*Math.PI);
      ctx.strokeStyle="rgba(10,13,18,.95)";ctx.lineWidth=2.8*pixelRatio;ctx.stroke();
      ctx.strokeStyle="rgba(255,255,255,.97)";ctx.lineWidth=1.2*pixelRatio;ctx.stroke();
      canvas.setAttribute("aria-valuenow",String(probe));
      canvas.setAttribute("aria-valuetext",probe+" degrees from the surface normal");
      active=true;
      return true;
    }

    canvas.addEventListener("click",event=>{
      if (!active) return;
      const box=canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x=(event.clientX-box.left)/box.width-.5;
      const y=(event.clientY-box.top)/box.height-.5;
      const radius=Math.hypot(x,y)/.45;
      if (radius>1) return;
      onAngleFromUser(Math.min(maxPick,Math.round(Math.asin(radius)*degrees)));
    });
    canvas.addEventListener("keydown",event=>{
      if (!active) return;
      const step=event.shiftKey?5:1;
      const keys={ArrowLeft:probe-step,ArrowDown:probe-step,ArrowRight:probe+step,ArrowUp:probe+step,Home:0,End:maxPick};
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      onAngleFromUser(bounded(keys[event.key],0,maxPick));
    });
    function hide() {
      active=false;cachedImage=null;previousKey=null;
    }
    return {draw,hide};
  }

  function png(sampleAtAngle) {
    const size=768;
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext("2d");
    if (!ctx || typeof canvas.toBlob!=="function") throw new Error("This browser cannot export a shader-ball PNG.");
    ctx.putImageData(makePixels(ctx,geometry(size),sampleAtAngle),0,0);
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>{
        if (blob && blob.type==="image/png" && blob.size>0) resolve(blob);
        else reject(new Error("The browser could not encode the shader-ball PNG."));
      },"image/png");
    });
  }

  globalThis.ShaderBall=Object.freeze({create,png});
})();
