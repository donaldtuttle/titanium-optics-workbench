/* Preserve the original native specification text outside narrowly verified edits. */
(() => {
  "use strict";

  const seedText = '{"Multi-Layer Optics Dielectric ":{"abbe":55.0,"n":1.5},"layers":[{"material":"Multi-Layer Optics Dielectric "}]}';

  function readJson(text) {
    if (typeof text !== "string") throw new Error("Paste the plain JSON specification.");
    let cursor = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    const whitespace = /[\x20\t\n\r]*/y;
    const stringLiteral = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y;
    const numberLiteral = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    const literal = /true|false|null/y;

    function error(message) {
      throw new Error(message + " (character " + (cursor + 1) + ").");
    }

    function match(pattern) {
      pattern.lastIndex = cursor;
      const token = pattern.exec(text);
      if (!token) return null;
      cursor = pattern.lastIndex;
      return token[0];
    }

    function readString() {
      const source = match(stringLiteral);
      if (source === null) error("Expected a quoted JSON string");
      return JSON.parse(source);
    }

    function readValue(depth) {
      match(whitespace);
      if (depth > 256) error("Specification exceeds the supported JSON nesting depth");
      const start = cursor;
      const symbol = text[cursor];
      if (symbol === "{" || symbol === "[") {
        const object = symbol === "{";
        const end = object ? "}" : "]";
        const result = object ? {kind: "object", fields: new Map()} : {kind: "array", items: []};
        cursor++;
        match(whitespace);
        if (text[cursor] !== end) {
          for (;;) {
            if (object) {
              const key = readString();
              if (result.fields.has(key)) error("Duplicate key " + JSON.stringify(key));
              match(whitespace);
              if (text[cursor] !== ":") error("Expected a colon after the property name");
              cursor++;
              result.fields.set(key, readValue(depth + 1));
            } else {
              result.items.push(readValue(depth + 1));
            }
            match(whitespace);
            if (text[cursor] === end) break;
            if (text[cursor] !== ",") error("Expected a comma or closing delimiter");
            cursor++;
            match(whitespace);
          }
        }
        cursor++;
        return {...result,start,end:cursor};
      }
      if (symbol === '"') return {kind: "string", value: readString()};
      const num = match(numberLiteral);
      if (num !== null) return {kind: "number", value: Number(num), raw:num, start, end: cursor};
      const other = match(literal);
      if (other !== null) return {kind: "literal", value:other};
      error("Expected a JSON value");
    }

    const root = readValue(0);
    match(whitespace);
    if (cursor !== text.length) error("Unexpected content after the specification");
    return root;
  }

  function eligibleFilms(root) {
    const layers = root.kind === "object" && root.fields.get("layers");
    if (layers?.kind !== "array" || !layers.items.length) {
      throw new Error('Expected the inner specification with a nonempty "layers" array.');
    }
    const counts = new Map();
    const materials = layers.items.map((layer, index) => {
      const ref = layer.kind === "object" && layer.fields.get("material");
      if (ref?.kind !== "string" || !ref.value.length || ref.value === "layers" || !root.fields.has(ref.value)) {
        throw new Error("Layer " + (index + 1) + " must reference a named material defined in this specification.");
      }
      counts.set(ref.value, (counts.get(ref.value) || 0) + 1);
      return ref.value;
    });
    const films = [];
    for (let index = 1; index < materials.length; index++) {
      const material = materials[index];
      const definition = root.fields.get(material);
      if (counts.get(material) !== 1 || definition.kind !== "object" || definition.fields.size !== 2) continue;
      const n = definition.fields.get("n");
      const abbe = definition.fields.get("abbe");
      if (n?.kind === "number" && Number.isFinite(n.value) && n.value > 0 &&
          abbe?.kind === "number" && Number.isFinite(abbe.value) && abbe.value >= 0) {
        films.push({index, material, n, abbe});
      }
    }
    return films;
  }

  function inspect(text) {
    const layers = eligibleFilms(readJson(text)).map(film => ({
      index: film.index, material: film.material, n: film.n.value, abbe: film.abbe.value
    }));
    return {layers};
  }

  function validateDielectric(values) {
    if (!Number.isFinite(values?.n) || values.n <= 0 ||
        !Number.isFinite(values?.abbe) || values.abbe < 0) {
      throw new Error("Enter a positive finite film index and a finite nonnegative Abbe number.");
    }
  }

  function substrateDemo(values) {
    validateDielectric(values);
    const example = JSON.parse(seedText);
    const dielectric = example[example.layers[0].material];
    dielectric.n = values.n;
    dielectric.abbe = values.abbe;
    return JSON.stringify(example, null, 2);
  }

  function patch(text, index, values) {
    validateDielectric(values);
    const film = eligibleFilms(readJson(text)).find(item => item.index === index);
    if (!film) throw new Error("Select a uniquely referenced dielectric film with numeric n and abbe fields.");
    return replaceRanges(text, dielectricEdits(film, values));
  }

  function dielectricEdits(film, values) {
    return ["n", "abbe"].filter(k => film[k].value !== values[k])
      .map(k => ({start:film[k].start, end:film[k].end, replacement:String(values[k])}));
  }

  function replaceRanges(text, edits) {
    for (const {start,end,replacement} of edits.sort((a,b) => b.start-a.start)) {
      text = text.slice(0,start) + replacement + text.slice(end);
    }
    return text;
  }

  // Equate formatting such as 1.00e3 and 1000 without losing integer precision
  // in opaque optical payloads whose values can exceed IEEE-754 precision.
  function exactDecimal(raw) {
    const [number, exponent="0"] = raw.toLowerCase().split("e");
    const unsigned = number.replace(/^-/, "");
    const [whole, fraction=""] = unsigned.split(".");
    const digits = (whole+fraction).replace(/^0+/, "");
    if (!digits) return "0";
    const coefficient = digits.replace(/0+$/, "");
    if (exponent.length > 32) return raw;
    const power = BigInt(exponent) + BigInt(digits.length-coefficient.length-fraction.length);
    return (number.startsWith("-") ? "-" : "") + coefficient + "e" + power;
  }

  function thicknessChange(a, b, index) {
    let change;
    function mismatch() {
      throw new Error("The captures must differ only in one numeric field of the selected layer. Change only its thickness in KeyShot.");
    }
    function compare(left, right, path) {
      if (!right || left.kind !== right.kind) mismatch();
      if (left.kind === "object") {
        if (left.fields.size !== right.fields.size) mismatch();
        for (const [key,item] of left.fields) compare(item,right.fields.get(key),[...path,key]);
      } else if (left.kind === "array") {
        if (left.items.length !== right.items.length) mismatch();
        left.items.forEach((item,i) => compare(item,right.items[i],[...path,i]));
      } else if (left.kind === "number") {
        if (left.raw === right.raw || exactDecimal(left.raw) === exactDecimal(right.raw)) return;
        if (change || path[0] !== "layers" || path[1] !== index || path.length < 3) mismatch();
        change = {left,right,path};
      } else if (left.value !== right.value) mismatch();
    }
    compare(a,b,[]);
    if (!change) throw new Error("The captures contain the same values. Copy the second specification after changing the coating thickness.");
    return change;
  }

  function derive(aText,bText,filmIndex,aNm,bNm) {
    if (![aNm,bNm].every(n => Number.isFinite(n) && n > 0) || aNm===bNm) {
      throw new Error("Enter two distinct positive thickness readings in nanometers.");
    }
    const a=readJson(aText), b=readJson(bText);
    const film=eligibleFilms(a).find(f => f.index===filmIndex);
    if (!film) throw new Error("Choose a uniquely named non-base dielectric containing numeric n and abbe.");
    const layers=a.fields.get("layers").items;
    if (layers.length !== 2) throw new Error("Use exactly two layers for this preview: the native substrate and one dielectric coating.");
    const substrate=layers[0].fields.get("material").value, base=a.fields.get(substrate);
    const usable=(base.kind==="object" && base.fields.size>0) ||
      (base.kind==="array" && base.items.length>0) || (base.kind==="string" && base.value.length>0);
    if (!usable) throw new Error("Capture a native stack with a defined substrate.");
    const change=thicknessChange(a,b,filmIndex);
    const v1=change.left.value, v2=change.right.value;
    const s1=v1/aNm, s2=v2/bNm, slope=(v2-v1)/(bNm-aNm);
    if (![v1,v2,s1,s2,slope].every(x=>Number.isFinite(x) && x>0) ||
        Math.abs(s1-s2) > 1e-6*Math.max(s1,s2) || Math.abs(slope-s1)> 2e-6*Math.max(s1,slope)) {
      throw new Error("The changed number does not scale proportionally with the two positive nanometer readings. Check the units and capture a larger change.");
    }
    // Snap ordinary unit conversions near a power of ten, accommodating printed
    // float32 values; otherwise retain the empirically observed proportional scale.
    const best = aNm>bNm ? s1 : s2;
    const decade=Math.pow(10,Math.round(Math.log10(best)));
    const scale=Number.isFinite(decade) && Math.abs(best-decade)<=1e-6*best ? decade : best;
    const profile={version:1,aText,bText,filmIndex,aNm,bNm,material:film.material,substrate,
      fieldPath:Object.freeze(change.path),scale};
    return {profile:Object.freeze(profile),film,layers,change};
  }

  const cache=new WeakMap();
  function calibrate(aText,bText,filmIndex,aNm,bNm) {
    const result=derive(aText,bText,filmIndex,aNm,bNm);
    cache.set(result.profile,result);
    return result.profile;
  }

  function exportTarget(profile,values) {
    validateDielectric(values);
    if (!Number.isFinite(values.thickness) || values.thickness < 0) throw new Error("Use a finite nonnegative thickness in nanometers.");
    if (profile?.version!==1) throw new Error("Set up a native two-capture profile first.");
    // A restored JSON profile must earn its path and scale again from both
    // captures. Only the original immutable in-memory profile uses cached offsets.
    const data=cache.get(profile) || derive(profile.aText,profile.bText,profile.filmIndex,profile.aNm,profile.bNm);
    const p=data.profile;
    if (values.thickness===0) {
      // Native layer deletion leaves the named material definition available.
      // Keep the base record; omit only the comma and now-absent coating record.
      return replaceRanges(p.aText,[{start:data.layers[0].end,end:data.layers[1].end,replacement:""}]);
    }
    const edits=dielectricEdits(data.film,values);
    if (values.thickness!==p.aNm) {
      const numeric=values.thickness*p.scale;
      if (!Number.isFinite(numeric) || numeric<=0) throw new Error("The requested thickness is outside the numeric range of this profile.");
      const replacement=values.thickness===p.bNm ? data.change.right.raw : String(Number(numeric.toPrecision(15)));
      edits.push({start:data.change.left.start,end:data.change.left.end,replacement});
    }
    return replaceRanges(p.aText,edits);
  }

  window.MloExport = Object.freeze({seedText, substrateDemo, inspect, patch, calibrate, exportTarget});
})();
