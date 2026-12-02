(() => {
  "use strict";
  const el=id=>document.getElementById(id);
  const percent=v=>(100*v).toFixed(2)+"%";
  function points(v) {
    const rounded=Number(v.toFixed(2));
    return (rounded>0?"+":"")+rounded.toFixed(2)+" pp";
  }
  const parameterLabels={n:"film IOR",thickness:"film thickness",angle:"viewing angle"};
  function inputRecord(s){
    return {film_thickness_nm:s.thickness,film_index_nd:s.n,film_abbe_vd:s.dispersion?s.abbe:null,
      outside_index:s.outside,angle_from_normal_deg:s.angle};
  }
  function recipe(s) {
    return s.thickness+" nm · n "+s.n.toFixed(2)+" · "+s.angle+"° · "+
      (s.dispersion?"Abbe "+s.abbe:"dispersion off")+" · outside "+s.outside.toFixed(2);
  }
  function sampleRecord(item){
    const {settings:s,film}=item;
    return {inputs:inputRecord(s),display:{hex:film.hex,srgb8:[...film.rgb],srgb_gamut_clipped:film.clipped},
      lab_d65_from_spectrum:[...film.lab],reflectance_fraction:film.spectrum.map(p=>p[1])};
  }
  function create({setControl,download,sources}) {
    let current=null,reference=null,summary=null,probe=null;
    function readProbe(v) {
      probe=v;
      el("probeNm").textContent=v.nm+" nm";
      el("probeB").textContent=percent(v.b);
      el("probeABox").hidden=el("probeDiffBox").hidden=v.a===null;
      if(v.a!==null){
        el("probeA").textContent=percent(v.a);
        el("probeDiff").textContent=points(100*(v.b-v.a));
      }
    }
    const graph=SpectrumPlot.create(el("spectrum"),el("wavelengthProbe"),readProbe);
    function showRecipe(prefix,item) {
      el(prefix+"Chip").style.backgroundColor=item.film.hex;
      el(prefix+"Hex").textContent=item.film.hex;
      el(prefix+"Recipe").textContent=recipe(item.settings);
    }
    function syncSlider() {
      if(!current)return;
      const key=el("compareParameter").value,original=el(key),s=el("compareSlider");
      s.min=original.min;s.max=original.max;s.step=original.step;
      s.value=current.settings[key];
      const text=key==="n"?current.settings.n.toFixed(2):key==="thickness"?s.value+" nm":s.value+"°";
      s.setAttribute("aria-label","Live B "+parameterLabels[key]);s.setAttribute("aria-valuetext",text);
      el("compareSliderValue").textContent=text;
    }
    function render() {
      if(!current)return;
      const pinned=Boolean(reference);
      for(const id of ["compareSamples","compareResults","compareAdjust","compareClear","compareAKey"])el(id).hidden=!pinned;
      el("comparePin").textContent=pinned?"Repin A from live B":"Pin current film as A";
      graph.draw(current.film.spectrum,reference?.film.spectrum);
      if(!pinned)return;
      syncSlider();showRecipe("ref",reference);showRecipe("live",current);
      summary=OpticsCompareMath.summarize(reference.film,current.film);
      el("compareDE").textContent=summary.deltaE00.toFixed(2);
      const equalSpectra=summary.peak.signedPP===0;
      el("comparePeak").textContent=equalSpectra?"0.00 pp across all samples":points(summary.peak.signedPP)+" at "+summary.peak.nm+" nm";
      el("probePeak").disabled=equalSpectra;
    }
    function pin(s) {
      // Recalculate once from the pinned recipe so subsequent control updates cannot alter A.
      const copy={...s};reference={settings:copy,film:FilmOptics.sample(copy)};
    }
    el("comparePin").addEventListener("click",()=>{
      if(!current)return;
      pin(current.settings);render();
      el("compareStatus").textContent="Current film pinned as reference A.";
    });
    el("compareDemo").addEventListener("click",()=>{
      if(!current)return;
      pin({...current.settings,n:2.00});
      el("compareParameter").value="n";
      setControl("n",2.60);
      el("compareStatus").textContent="Reference A uses IOR 2.00. Live B uses 2.60 at the same thickness and viewing angle.";
    });
    el("compareClear").addEventListener("click",()=>{
      reference=null;summary=null;render();el("compareStatus").textContent="Reference A cleared.";
    });
    el("compareParameter").addEventListener("change",syncSlider);
    el("compareSlider").addEventListener("input",()=>setControl(el("compareParameter").value,Number(el("compareSlider").value)));
    el("probePeak").addEventListener("click",()=>{
      if(!summary)return;
      graph.setProbeNm(summary.peak.nm);
    });
    el("compareDownload").addEventListener("click",()=>{
      if(!reference||!current||!summary||!probe)return;
      const record={
        kind:"Optics workbench simulated A/B comparison",version:1,
        model:{stack:"surround / single smooth lossless dielectric film / semi-infinite elemental Ti",
          titanium:"Johnson and Christy (1974), room temperature, interpolated n,k",illumination:"CIE D65",observer:"CIE 1931 2 degree",
          reflection:"unpolarized specular",dispersion:"constant index or two-term Cauchy from n_d and V_d",
          color_difference:"CIEDE2000, kL=kC=kH=1, pre-display-clipping Lab",curve_difference:"B minus A, in percentage points"},
        wavelengths_nm:current.film.spectrum.map(p=>p[0]),
        A:sampleRecord(reference),B:sampleRecord(current),
        comparison:{delta_e_00:summary.deltaE00,largest_absolute_difference:{wavelength_nm:summary.peak.signedPP===0?null:summary.peak.nm,
          signed_percentage_points:summary.peak.signedPP},rms_difference_percentage_points:summary.rmsPP},
        probe:{wavelength_nm:probe.nm,A_reflectance_fraction:probe.a,B_reflectance_fraction:probe.b,
          B_minus_A_percentage_points:100*(probe.b-probe.a)},
        sources:{...sources,ciede2000:"https://doi.org/10.1002/col.20070"}
      };
      download("titanium-simulated-comparison.json",JSON.stringify(record,null,2));
    });
    return {update(settings,film){current={settings:{...settings},film};render()}};
  }
  globalThis.OpticalComparison=Object.freeze({create});
})();
