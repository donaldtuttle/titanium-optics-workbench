/* Package current optical controls with the local KeyShot builder. Native profiles stay in this browser. */
(() => {
  "use strict";
  const el=id=>document.getElementById(id);
  const storageKey="titanium-workbench.mlo-calibration.v1";
  const settingsLine='SETTINGS = {"thickness": 145.0, "n": 2.6, "abbe": 0.0, "outside": 1.0}';
  const embeddedLine='EMBEDDED_SPEC_B64 = ""';
  function evidence(profile){
    const {version,aText,bText,filmIndex,aNm,bNm}=profile;
    return {version,aText,bText,filmIndex,aNm,bNm};
  }
  function validate(input){
    if(input?.version!==1 || input.filmIndex!==1) throw new Error("Choose a two-layer workbench profile with a captured substrate and coating.");
    return MloExport.calibrate(input.aText,input.bText,input.filmIndex,input.aNm,input.bNm);
  }
  function base64Utf8(text){
    const bytes=new TextEncoder().encode(text);
    const chunks=[];
    for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
    return btoa(chunks.join(""));
  }
  async function utf8(file){
    if(!file)throw new Error("Select both specification files.");
    return new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
  }
  function setUrl(link,text,type,name){
    const old=link.getAttribute("href");
    if(old?.startsWith("blob:"))URL.revokeObjectURL(old);
    link.removeAttribute("href");link.hidden=text===null;
    if(text!==null){link.href=URL.createObjectURL(new Blob([text],{type}));link.download=name;}
  }
  function create({download}){
    let state=null,baseProfile=null,template=null,request=null,active=false,revision=0,lastKey="",fileEpoch=0;
    let storageNotice="";
    try {
      const saved=localStorage.getItem(storageKey);
      if(saved)baseProfile=validate(JSON.parse(saved));
    } catch {storageNotice="A saved profile could not be read. You can load a profile file for this session.";}
    function profileInfo(){
      const info=baseProfile?'Active substrate '+JSON.stringify(baseProfile.substrate)+' · coating '+JSON.stringify(baseProfile.material)+'.':'No profile loaded. The first builder reads two reference materials in KeyShot.';
      el("nativeProfileStatus").textContent=[info,storageNotice].filter(Boolean).join(" ");
      el("profileActions").hidden=!baseProfile;
    }
    function generate(){
      if(!active||!state)return;
      const {settings:s,film}=state;
      const recipe={thickness:s.thickness,n:s.n,abbe:s.dispersion?s.abbe:0,outside:s.outside};
      const tag=s.thickness+"nm-n"+s.n.toFixed(2).replace(".","p")+"-V"+recipe.abbe;
      el("generatorChip").style.backgroundColor=film.hex;
      el("generatorColor").textContent=film.hex+" · optical film";
      el("generatorSettings").textContent=s.thickness+" nm · film n "+s.n.toFixed(2)+" · Abbe "+recipe.abbe+" · outside n "+s.outside.toFixed(2);
      el("generatorOutside").textContent=s.outside.toFixed(2);
      el("generatorInstructions").textContent=baseProfile?
        "This builder includes your calibrated native stack. Run it in KeyShot 2026.3, including in a blank scene, and choose the output folder.":
        "First run: in KeyShot, select two copies of your two-layer MLO at 50 nm and 100 nm. The builder uses them to generate this finish and a reusable profile. See First build in KeyShot below.";
      const key=JSON.stringify(recipe)+"/"+revision+"/"+Boolean(template);
      if(key===lastKey)return;
      const py=el("nativeBuilderLink"),specLink=el("nativeSpecLink");
      const filename="Titanium-MLO-"+tag;
      try{
        const spec=baseProfile?MloExport.exportTarget(baseProfile,recipe):null;
        setUrl(specLink,spec,"application/json;charset=utf-8",filename+"-specification.json");
        const script=template?template.replace(settingsLine,()=>"SETTINGS = "+JSON.stringify(recipe))
          .replace(embeddedLine,()=>'EMBEDDED_SPEC_B64 = "'+(spec?base64Utf8(spec):"")+'"'):null;
        setUrl(py,script,"text/x-python;charset=utf-8",filename+"-builder.py");
        if(template)el("generatorStatus").textContent=baseProfile?"Builder and native specification ready.":"Builder ready for the first KeyShot run.";
        lastKey=key;
      }catch(e){
        // Do not leave an older recipe's download enabled after a failed update.
        setUrl(py,null);setUrl(specLink,null);
        el("generatorStatus").textContent="Could not generate this material: "+e.message;
      }
    }
    function install(profile){
      let notice="";
      try{localStorage.setItem(storageKey,JSON.stringify(evidence(profile)));}
      catch{notice="Available for this session only. Save a profile copy to keep it.";}
      baseProfile=profile;storageNotice=notice;revision++;
      el("nativeProfileFeedback").textContent="Profile checked against both native thickness captures.";
      profileInfo();generate();
    }
    async function loadTemplate(){
      if(template||request)return;
      el("retryBuilder").hidden=true;el("generatorStatus").textContent="Preparing your KeyShot builder…";
      request=(async()=>{
        const res=await fetch("./native-mlo-builder.py.txt",{credentials:"same-origin"});
        if(!res.ok)throw new Error("HTTP "+res.status);
        const text=await res.text();
        if(text.split(settingsLine).length!==2 || text.split(embeddedLine).length!==2)throw new Error("The builder source is incomplete.");
        template=text;
      })();
      try{await request;generate();}
      catch{el("generatorStatus").textContent="Could not load the builder. Reload it to enable the Python download.";el("retryBuilder").hidden=false;}
      finally{request=null;}
    }
    el("retryBuilder").addEventListener("click",loadTemplate);
    el("nativeProfileFile").addEventListener("change",async()=>{
      const file=el("nativeProfileFile").files[0];if(!file)return;
      const epoch=++fileEpoch;
      try{
        const value=JSON.parse(await utf8(file));
        if(epoch===fileEpoch)install(validate(value));
      }catch(e){if(epoch===fileEpoch)el("nativeProfileFeedback").textContent="Profile not loaded. "+e.message;}
      finally{if(epoch===fileEpoch)el("nativeProfileFile").value="";}
    });
    el("useCaptureFiles").addEventListener("click",async()=>{
      const epoch=++fileEpoch;
      const readings=[Number(el("captureANm").value),Number(el("captureBNm").value)];
      try{
        const [a,b]=await Promise.all([utf8(el("captureAFile").files[0]),utf8(el("captureBFile").files[0])]);
        if(epoch===fileEpoch)install(MloExport.calibrate(a,b,1,...readings));
      }catch(e){if(epoch===fileEpoch)el("nativeProfileFeedback").textContent="Capture pair not loaded. "+e.message;}
    });
    el("saveProfile").addEventListener("click",()=>{if(baseProfile)download("titanium-mlo-profile.json",JSON.stringify(evidence(baseProfile),null,2));});
    el("forgetProfile").addEventListener("click",()=>{
      ++fileEpoch;
      baseProfile=null;revision++;storageNotice="";
      try{localStorage.removeItem(storageKey);}
      catch{storageNotice="This session has been cleared. Browser storage is inaccessible.";}
      el("nativeProfileFeedback").textContent="";
      profileInfo();generate();
    });
    profileInfo();
    return {
      setActive(value){active=value;if(active){generate();loadTemplate();}},
      update(settings,film){state={settings:{...settings},film};generate();}
    };
  }
  globalThis.NativeMloExport=Object.freeze({create});
})();
