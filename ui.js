(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const controls = ["thickness", "n", "angle", "abbe", "outside"];
  const initial = {thickness:145, n:2.6, angle:0, abbe:55, outside:1};
  const buttons = selector => Array.from(document.querySelectorAll(selector));
  const targets = [
    ["Cosmic Orange","#D77B48"],["Natural Titanium","#A69D90"],["Blue Titanium","#414B5B"],
    ["White Titanium","#DFDDD7"],["Black Titanium","#484848"],["Desert Titanium","#BFA48D"],
    ["Red","#FF0000"],["Green","#00FF00"],["Blue","#0000FF"],["Orange","#FF8000"]
  ];
  const sources = {
    keyshot_example:"https://github.com/donaldtuttle/Unofficial_KeyShot_Python/blob/ac315d914f357965208314cde789fa4e314750e3/lux%20python%20material%20scripting%20guide%20and%20parameters/Material%20Multi-Layer%20Optics.txt",
    titanium:"https://doi.org/10.1103/PhysRevB.9.5056",
    d65:"https://doi.org/10.25039/CIE.DS.hjfjmt59",
    observer:"https://doi.org/10.25039/CIE.DS.xvudnb9b",
    thin_film:"https://arxiv.org/abs/1603.02720"
  };
  let sweepKey = "", samples = [], result, selectedTarget = null;
  let films = [], rawSpec = "", rawPrefix = "", fileEpoch = 0;
  const settings = () => ({
    ...Object.fromEntries(controls.map(id => [id, Number(el(id).value)])),
    dispersion: el("dispersion").checked
  });
  const filmValues = () => ({n: Number(el("n").value), abbe: el("dispersion").checked ? Number(el("abbe").value) : 0});

  const swatch=SwatchPreview.create({colorLab,onSampleAngle:angle=>{
    el("angle").value=angle;
    refresh();
  }});

  const comparison=OpticalComparison.create({sources,download,setControl(key,value) {
    el(key).value=value;
    refresh();
  }});

  const nativeExport=NativeMloExport.create({download});
  el("quickBallPng").addEventListener("click",async()=>{
    el("quickBallPng").disabled=true;
    try{const name=await swatch.saveBallPNG();el("ballFileStatus").textContent="Download requested: "+name;}
    catch(error){el("ballFileStatus").textContent=error.message;}
    finally{el("quickBallPng").disabled=false;}
  });

  function switchTab(id) {
    if (id.startsWith("guide-")) id="guide";
    if (id==="native-film") id="export";
    if (!["picker","export","guide","test"].includes(id)) id="picker";
    for (const b of buttons("[data-tab]")) {
      const active = b.dataset.tab === id;
      el(b.dataset.tab).hidden = !active;
      if (active) b.setAttribute("aria-current","page");
      else b.removeAttribute("aria-current");
    }
    nativeExport.setActive(id==="export");
    if (id === "picker") requestAnimationFrame(()=>swatch.paint());
  }
  for (const b of buttons("[data-tab]")) {
    b.addEventListener("click", () => {
      if (location.hash !== "#" + b.dataset.tab) location.hash = b.dataset.tab;
      switchTab(b.dataset.tab);
      window.scrollTo(0,0);
    });
  }
  function followHash(){
    const target=location.hash.slice(1);
    switchTab(target);
    if(target.startsWith("guide-") || target==="native-film" || target==="compare") {
      requestAnimationFrame(()=>document.getElementById(target)?.scrollIntoView?.({block:"start"}));
    }
  }
  window.addEventListener("hashchange",followHash);

  function colorLab(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(c => {
      const v = parseInt(c,16)/255;
      return v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4;
    });
    const xyz = [
      (0.4124564*r + 0.3575761*g + 0.1804375*b)/0.95047,
      0.2126729*r + 0.7151522*g + 0.0721750*b,
      (0.0193339*r + 0.1191920*g + 0.9503041*b)/1.08883
    ];
    const [x,y,z] = xyz.map(v => v > (6/29)**3 ? Math.cbrt(v) : v/(3*(6/29)**2)+4/29);
    return [116*y-16,500*(x-y),200*(y-z)];
  }
  function deltaE(a,b) {
    return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  }
  function closest(target) {
    const lab = colorLab(target[1]);
    let best = {nm:0,delta:Infinity};
    samples.forEach((s,nm) => {
      const delta = deltaE(s.lab,lab);
      if (delta < best.delta) best = {nm,delta};
    });
    return best;
  }
  for (const target of targets) {
    const b = document.createElement("button");
    const dot = document.createElement("i");
    dot.style.backgroundColor = target[1];
    b.append(dot,document.createTextNode(target[0])); b.title = target[1];
    b.setAttribute("aria-pressed","false");
    b.addEventListener("click", () => {
      selectedTarget = target;
      el("thickness").value = closest(target).nm;
      refresh();
    });
    el("targets").append(b);
  }

  el("matchCustom").addEventListener("click", () => {
    selectedTarget = ["Custom",el("customTarget").value.toUpperCase()];
    el("thickness").value=closest(selectedTarget).nm;
    refresh();
  });

  function paintSweep(s) {
    const key = [s.n,s.angle,s.outside,s.dispersion,s.dispersion?s.abbe:0].join("/");
    if (sweepKey === key) return;
    sweepKey = key;
    samples = Array.from({length:301}, (_,thickness) => FilmOptics.sample({...s,thickness}));
    const ctx = el("sweep").getContext("2d");
    if (!ctx) {
      const stops = samples.filter((_,i) => i % 5 === 0).map(s => s.hex);
      el("sweep").style.background = "linear-gradient(to right," + stops.join(",") + ")";
      return;
    }
    const pixels = ctx.createImageData(301,1);
    samples.forEach((value,i) => pixels.data.set([...value.rgb,255],i*4));
    ctx.putImageData(pixels,0,0);
  }
  function updatePatchInfo(){
    const f=films.find(film => film.index===Number(el("film").value));
    const v=filmValues(), readable="n "+v.n.toFixed(2)+" · Abbe "+v.abbe;
    el("patchValues").textContent=f ? "Layer "+(f.index+1)+" currently has n "+f.n+" and Abbe "+f.abbe+". Export selection: "+readable+"." : "Current export selection: "+readable+".";
    el("demoValues").textContent="Dielectric substrate demo: "+readable+".";
    el("patch").disabled=!f;
  }
  function refresh() {
    const s=settings();
    paintSweep(s);
    result = samples[s.thickness];
    const value=result;
    swatch.update(s,value,samples[0]);
    el("thicknessO").textContent=s.thickness+" nm";el("nO").textContent=s.n.toFixed(2);el("angleO").textContent=s.angle+"°";
    el("outsideO").textContent=s.outside.toFixed(2);el("abbeO").textContent=s.dispersion?String(s.abbe):"Off";el("abbe").disabled=!s.dispersion;
    el("sweepInput").value=s.thickness; el("marker").style.left=s.thickness/3+"%";
    for(const b of buttons("[data-n]")) {
      const n = Number(b.dataset.n);
      const comparison = n === s.n ? value : FilmOptics.sample({...s,n});
      b.setAttribute("aria-pressed",String(n===s.n));
      b.style.setProperty("--sample-color",comparison.hex);
      b.title = "Film n "+n.toFixed(2)+" · "+comparison.hex+" at "+s.thickness+" nm";
    }
    for(const b of el("targets").children) b.setAttribute("aria-pressed",String(selectedTarget && b.textContent===selectedTarget[0] || false));
    if(selectedTarget){
      const best=closest(selectedTarget);
      el("targetread").textContent=selectedTarget[0]+" "+selectedTarget[1]+" · Closest at "+best.nm+" nm (ΔE76 "+best.delta.toFixed(1)+"). Selected "+s.thickness+" nm (ΔE76 "+deltaE(value.lab,colorLab(selectedTarget[1])).toFixed(1)+").";
    }else el("targetread").textContent="";
    comparison.update(s,value);nativeExport.update(s,value);updatePatchInfo();
  }
  for(const id of [...controls,"dispersion"]) el(id).addEventListener("input",refresh);
  el("sweepInput").addEventListener("input",() => {el("thickness").value=el("sweepInput").value;refresh()});
  for(const b of buttons("[data-n]")) b.addEventListener("click",() => {el("n").value=b.dataset.n;refresh()});
  function reset() {
    for(const [id,value] of Object.entries(initial)) el(id).value=value;
    el("dispersion").checked=false;selectedTarget=null;refresh();
  }
  el("reset").addEventListener("click",reset);
  el("copyhex").addEventListener("click",async () => {
    const hex=el("hex").textContent;
    try{
      await navigator.clipboard.writeText(hex);
      el("copyhex").textContent="Copied";el("feedback").textContent=hex+" copied.";
      setTimeout(()=>{el("copyhex").textContent="Copy HEX"},1200);
    }catch{
      const range=document.createRange();range.selectNodeContents(el("hex"));
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      el("feedback").textContent="HEX selected. Use the system Copy command.";
    }
  });

  function inspectNative(){
    const old=el("film").value;
    el("film").replaceChildren();films=[];
    el("parseStatus").classList.remove("err");
    if(rawSpec.trim()){
      try{
        films=MloExport.inspect(rawSpec).layers;
        for(const f of films){
          const opt=document.createElement("option");
          opt.value=f.index;opt.textContent="Layer "+(f.index+1)+" · "+JSON.stringify(f.material);el("film").append(opt);
        }
        if(films.some(f=>String(f.index)===old))el("film").value=old;
        el("parseStatus").textContent=films.length?"Found "+films.length+" eligible dielectric coating"+(films.length===1?".":"s."):"No eligible coating. Use a non-base layer with an unshared definition containing only numeric n and abbe.";
      }catch(error){el("parseStatus").textContent=error.message;el("parseStatus").classList.add("err")}
    }else el("parseStatus").textContent="A native capture enables the edited specification download.";
    el("filmSelect").hidden=!films.length;updatePatchInfo();
  }
  function setSpec(text){
    rawPrefix=text.startsWith("\uFEFF")?"\uFEFF":"";
    rawSpec=text.slice(rawPrefix.length);
    inspectNative();
  }
  el("native").addEventListener("input",()=>{fileEpoch++;el("file").value="";setSpec(el("native").value)});
  el("file").addEventListener("change",async () => {
    const file=el("file").files[0];if(!file)return;
    const epoch=++fileEpoch;
    rawSpec="";rawPrefix="";el("native").value="";inspectNative();
    try{
      const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
      if(epoch!==fileEpoch)return;
      el("native").value=text;setSpec(text);
    }catch{
      if(epoch!==fileEpoch)return;
      el("parseStatus").textContent="Could not read this file as UTF-8 text. Copy the plain text from the editor instead.";
      el("parseStatus").classList.add("err");
    }
  });
  el("film").addEventListener("change",updatePatchInfo);
  el("seed").textContent=MloExport.seedText;
  function download(filename,text) {
    const url=URL.createObjectURL(new Blob([text],{type:"application/json;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    el("feedback").textContent="Download requested: "+filename;
  }
  el("downloadSeed").addEventListener("click",()=>download("mlo-documented-substrate.json",MloExport.seedText));
  el("downloadDemo").addEventListener("click",()=>download("mlo-dielectric-substrate-demo.json",MloExport.substrateDemo(filmValues())));
  el("patch").addEventListener("click",()=>{
    try{
      const text=MloExport.patch(rawSpec,Number(el("film").value),filmValues());
      download("mlo-native-film-edited.json",rawPrefix+text);
    }catch(error){el("parseStatus").textContent=error.message;el("parseStatus").classList.add("err")}
  });
  el("downloadRecord").addEventListener("click",()=>{
    const s=settings();
    const record={
      kind:"Optics workbench simulated preview record",version:1,
      description:"Browser comparison record. The spectrum is simulated; this file is not a KeyShot specification.",
      model:{geometry:"semi-infinite titanium, single planar lossless dielectric film, specular reflection",
        illumination:"CIE D65",observer:"CIE 1931 2 degree",polarization:"unpolarized",spectrum_step_nm:5,
        metal:"Johnson and Christy (1974), room-temperature elemental titanium n,k, linearly interpolated",
        film_dispersion:s.dispersion?"two-term Cauchy from n_d and V_d":"constant film index"},
      inputs:{film_thickness_nm:s.thickness,film_index_nd:s.n,film_abbe_vd:s.dispersion?s.abbe:null,outside_index:s.outside,angle_from_normal_deg:s.angle},
      display:{hex:result.hex,srgb8:result.rgb,hsv_deg_percent_percent:result.hsv,lab_d65_from_spectrum:result.lab,srgb_gamut_clipped:result.clipped},
      target:selectedTarget?{name:selectedTarget[0],illustrative_srgb_hex:selectedTarget[1]}:null,
      keyshot_comparison:{user_reported_preset:"Measured Anodized Titanium",reported_default_ior:2,reported_visual_match_range:[2.5,2.7],
        interpretation:"Visual comparison only. Preset control identity and equivalence to a dielectric film n are unverified.",
        shader_type:"lux_multilayer_thinfilm",separate_shader_setting:{ior_out:s.outside},
        film_candidates:filmValues(),thickness_transfer:"Use a calibrated native MLO profile or run the KeyShot builder.",runtime_status:"untested"},
      spectrum_columns:["wavelength_nm","modeled_specular_reflectance_fraction"],spectrum:result.spectrum,sources
    };
    download("titanium-simulated-preview.json",JSON.stringify(record,null,2));
  });
  reset();inspectNative();followHash();
  el("startup").hidden=true;
})();
