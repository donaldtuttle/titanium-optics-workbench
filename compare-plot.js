/* Interactive specular reflectance chart. Inputs are the model's 5 nm samples. */
(() => {
  "use strict";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const firstNm = 380, lastNm = 780, stepNm = 5;
  const colors = {live:"#c2caff", reference:"#f2c97e", axis:"#aeb5c2", grid:"#3c414d", probe:"#ccd0db"};
  const clamp = (v, lo, hi) => Math.min(hi,Math.max(lo,v));

  function create(svg, rangeInput, onProbe) {
    let live = null, pinned = null, nm = 550, width = 640, height = 190;
    const left = 43, top = 13, rightInset = 18, bottomInset = 28;
    const x = wavelength => left + (wavelength-firstNm)/(lastNm-firstNm)*(width-left-rightInset);
    const y = reflectance => top + (1-reflectance)*(height-top-bottomInset);

    function node(name, attrs, parent = svg) {
      const item = svg.ownerDocument.createElementNS(SVG_NS,name);
      for (const [key,value] of Object.entries(attrs)) item.setAttribute(key,String(value));
      parent.appendChild(item);
      return item;
    }

    svg.replaceChildren();
    svg.setAttribute("role","img");
    svg.setAttribute("preserveAspectRatio","none");
    svg.style.touchAction = "pan-y";
    svg.style.userSelect = "none";
    svg.style.cursor = "crosshair";
    node("title",{}).textContent = "Simulated specular reflectance";
    node("desc",{}).textContent = "Horizontal axis: wavelength in nanometers. Vertical axis: reflectance from zero to one hundred percent. Use the wavelength slider to read the curves.";
    const grid = node("g",{"aria-hidden":"true"});
    const curveStyle = {fill:"none","stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"};
    const liveCurve = node("path",{...curveStyle,stroke:colors.live,"stroke-width":2.6});
    const pinnedCurve = node("path",{...curveStyle,stroke:colors.reference,"stroke-width":2.1,"stroke-dasharray":"7 5"});
    const crosshair = node("line",{stroke:colors.probe,"stroke-width":1,"stroke-dasharray":"2 4"});
    const liveDot = node("circle",{r:4.3,fill:colors.live,stroke:"#171a20","stroke-width":1.5});
    const pinDot = node("path",{fill:"none",stroke:colors.reference,"stroke-width":2.0,"stroke-linejoin":"round"});
    rangeInput.min = firstNm;
    rangeInput.max = lastNm;
    rangeInput.step = stepNm;
    rangeInput.value = nm;

    function layout() {
      const box = svg.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        width = Math.max(160,Math.round(box.width));
        height = Math.max(88,Math.round(box.height));
      }
      svg.setAttribute("viewBox", "0 0 "+width+" "+height);
      grid.replaceChildren();
      const textStyle = {fill:colors.axis,"font-size":12,"font-family":"ui-monospace,monospace"};
      const levels = height>=165 ? [0,.25,.5,.75,1] : [0,.5,1];
      for (const level of levels) {
        const row = y(level);
        node("line",{x1:left,y1:row,x2:width-rightInset,y2:row,stroke:colors.grid},grid);
        node("text",{...textStyle,x:left-7,y:row+4,"text-anchor":"end"},grid).textContent = Math.round(level*100)+"%";
      }
      const ticks = width >= 315 ? [380,480,580,680,780] : [380,580,780];
      for (const tick of ticks) {
        node("text",{...textStyle,x:x(tick),y:height-6,"text-anchor":"middle"},grid).textContent = String(tick);
      }
    }

    function lineData(samples) {
      return samples.map(([wave,r],i) => (i?"L":"M")+x(wave).toFixed(2)+","+y(r).toFixed(2)).join(" ");
    }

    function positionProbe(notify) {
      if (!live) return;
      const i = (nm-firstNm)/stepNm;
      const a = pinned ? pinned[i][1] : null, b = live[i][1];
      const col = x(nm);
      crosshair.setAttribute("x1",col);
      crosshair.setAttribute("x2",col);
      crosshair.setAttribute("y1",top);
      crosshair.setAttribute("y2",height-bottomInset);
      liveDot.setAttribute("cx",col);
      liveDot.setAttribute("cy",y(b));
      if (pinned) {
        const centerY = y(a), r = 7.5;
        pinDot.setAttribute("d","M"+col+","+(centerY-r)+" l"+r+","+r+" -"+r+","+r+" -"+r+",-"+r+" Z");
      }
      const label = nm+" nanometers, live B "+(100*b).toFixed(1)+" percent"+
        (pinned?", reference A "+(100*a).toFixed(1)+" percent":"");
      rangeInput.setAttribute("aria-valuetext",label);
      svg.setAttribute("aria-label","Simulated specular reflectance. Probe at "+label+".");
      if (notify) onProbe({nm,a,b});
    }

    function paint(notify) {
      if (!live) return;
      liveCurve.setAttribute("d",lineData(live));
      pinnedCurve.setAttribute("display",pinned?"inline":"none");
      pinDot.setAttribute("display",pinned?"inline":"none");
      if (pinned) pinnedCurve.setAttribute("d",lineData(pinned));
      positionProbe(notify);
    }
    function resize() {
      layout();
      paint(false);
    }
    function select(value) {
      if (!Number.isFinite(value)) return;
      const next = clamp(firstNm+Math.round((value-firstNm)/stepNm)*stepNm,firstNm,lastNm);
      if (next===nm) return;
      nm=next;rangeInput.value=next;
      positionProbe(true);
    }
    function selectFromPointer(event) {
      const bounds = svg.getBoundingClientRect();
      if (!bounds.width) return;
      const col = (event.clientX-bounds.left)*width/bounds.width;
      select(firstNm+(col-left)*(lastNm-firstNm)/(width-left-rightInset));
    }

    svg.addEventListener("pointerdown",selectFromPointer);
    svg.addEventListener("pointermove",event=>{
      if (event.pointerType!=="touch" || event.buttons) selectFromPointer(event);
    });
    rangeInput.addEventListener("input",()=>select(Number(rangeInput.value)));
    layout();
    if (typeof ResizeObserver!=="undefined") new ResizeObserver(resize).observe(svg);
    else window.addEventListener("resize",resize);
    return {
      draw(liveSpectrum,pinnedSpectrum=null) {
        live=liveSpectrum;
        pinned=pinnedSpectrum;
        paint(true);
      },
      setProbeNm(value){select(value)},
      getProbeNm(){return nm}
    };
  }

  globalThis.SpectrumPlot=Object.freeze({create});
})();
