/* Visual swatch controls. Optical sweeps and KeyShot export consume the film model directly. */
(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const hexFrom = rgb => "#" + rgb.map(v => v.toString(16).padStart(2,"0")).join("").toUpperCase();
  const rgbFrom = hex => hex.slice(1).match(/../g).map(v => parseInt(v,16));

  function hsvFrom(rgb) {
    const [r,g,b]=rgb, max=Math.max(...rgb), min=Math.min(...rgb), delta=max-min;
    let hue=0;
    if (delta) {
      if (max===r) hue=(g-b)/delta;
      else if (max===g) hue=(b-r)/delta+2;
      else hue=(r-g)/delta+4;
    }
    return [(hue*60+360)%360,max?100*delta/max:0,100*max/255];
  }

  function create({colorLab, onSampleAngle}) {
    let showBall = location.hash==="#shader-ball";
    const sphere = ShaderBall.create(el("ballCanvas"),onSampleAngle);
    let current = null, sampleSphereColor = null;
    for (const {id,label} of BlendEngine.modes) {
      const option=document.createElement("option");
      option.value=id;option.textContent=label;el("blendMode").append(option);
    }

    function paint() {
      if (!current) return;
      const {settings,film,bare}=current;
      const mode=el("blendMode").value, useBlend=mode!=="original";
      const custom=el("blendBase").value==="color", opacity=Number(el("blendOpacity").value)/100;
      const base=custom?rgbFrom(el("blendColor").value):bare.rgb;
      const rgb=useBlend?BlendEngine.pixel(base,film.rgb,mode,opacity):film.rgb;
      const hex=useBlend?hexFrom(rgb):film.hex;
      const hsv=useBlend?hsvFrom(rgb):film.hsv;
      const lab=useBlend?colorLab(hex):film.lab;

      el("swatchTitle").textContent=useBlend?"Blended swatch":"Simulated swatch";
      el("chip").style.backgroundColor=hex;
      el("chip").style.color=lab[0]>65?"#0b0b0b":"#ffffff";
      el("chip").setAttribute("aria-label","Swatch "+hex);
      el("hex").textContent=hex;el("rgb").textContent=rgb.join("  ");
      el("hsv").textContent=Math.round(hsv[0])%360+"°  "+Math.round(hsv[1])+"%  "+Math.round(hsv[2])+"%";
      el("lab").textContent=lab.map(v=>v.toFixed(1)).join("  ");
      el("labLabel").textContent=useBlend?"Lab · sRGB/D65":"Lab · D65";
      el("cliphint").hidden=useBlend||!film.clipped;
      el("blendOptions").hidden=!useBlend;
      el("blendColor").hidden=!custom;
      el("blendPercent").textContent=Math.round(opacity*100)+"%";
      el("rawChip").style.backgroundColor=film.hex;el("rawHex").textContent=film.hex;
      el("baseChip").style.backgroundColor=hexFrom(base);el("baseHex").textContent=hexFrom(base);

      sampleSphereColor=angle=>{
        const local={...settings,angle};
        const filmRGB=FilmOptics.sample(local).rgb;
        if (!useBlend) return filmRGB;
        const baseRGB=custom?base:FilmOptics.sample({...local,thickness:0}).rgb;
        return BlendEngine.pixel(baseRGB,filmRGB,mode,opacity);
      };
      el("ballStage").hidden=!showBall;
      el("chip").hidden=showBall;
      if (showBall && !el("picker").hidden) {
        // Angle moves the probe. The sphere's visible normals span the full range.
        const key=[settings.thickness,settings.n,settings.outside,settings.dispersion?settings.abbe:0,
          mode,useBlend?opacity:0,useBlend&&custom?el("blendColor").value:"Ti"].join("/");
        const available=sphere.draw({angle:settings.angle,cacheKey:key,sampleAtAngle:sampleSphereColor});
        if (!available) {
          showBall=false;el("ballStage").hidden=true;el("chip").hidden=false;
          el("viewBall").disabled=true;
          el("ballHelp").textContent="This browser cannot draw the shader ball. The flat swatch shows the selected color.";
        }
      }
      el("ballHelp").hidden=!showBall && !el("viewBall").disabled;
      el("angleLabel").textContent=showBall?"Sample angle on ball":"Specular viewing angle";
      el("viewFlat").setAttribute("aria-pressed",String(!showBall));
      el("viewBall").setAttribute("aria-pressed",String(showBall));
    }

    function selectBall(selected) {
      showBall=selected;
      if (!selected) sphere.hide();
      paint();
    }
    el("viewFlat").addEventListener("click",()=>selectBall(false));
    el("viewBall").addEventListener("click",()=>selectBall(true));
    for (const id of ["blendMode","blendBase"]) el(id).addEventListener("change",paint);
    for (const id of ["blendColor","blendOpacity"]) el(id).addEventListener("input",paint);
    window.addEventListener("hashchange",()=>{if(location.hash==="#shader-ball") selectBall(true)});
    if ("ResizeObserver" in window) {
      new ResizeObserver(()=>{if(showBall&&!el("picker").hidden)paint()}).observe(el("ballStage"));
    }
    async function saveBallPNG() {
      if (!current || !sampleSphereColor) throw new Error("The shader-ball preview is still initializing.");
      const {thickness,n}=current.settings;
      const mode=el("blendMode").value;
      const filename="titanium-ball-"+thickness+"nm-n"+n.toFixed(2)+"-"+mode+".png";
      const blob=await ShaderBall.png(sampleSphereColor);
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url;link.download=filename;document.body.appendChild(link);
      try {link.click();}
      finally {link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      return filename;
    }
    return {
      saveBallPNG,
      update(settings,film,bare){current={settings,film,bare};paint()},
      paint
    };
  }
  window.SwatchPreview=Object.freeze({create});
})();
