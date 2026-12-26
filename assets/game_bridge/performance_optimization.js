(function () {
  "use strict";
  // This script alone decides whether a game is compatible: install() checks
  // the engine functions, and every draw checks its live state. Never import
  // modules here: touching the game's module graph early can break GP startup.
  const host = window.__gardendlessHost;
  const config = host?.config;
  if (!config || window.__gardendlessRendering) return;
  if (config.performanceOptimizationEnabled !== true) return report("off");
  if (config.hasGpNext && !config.gpNextCompatible) return report("unsupported");

  let state = "waiting";
  let attempts = 0;
  let timer;
  let director;
  let canvas;
  let sceneEvent;
  let intact;
  let inBattle = false;
  const undo = [];
  Object.defineProperty(window, "__gardendlessRendering", {
    value: Object.freeze({get state() { return state; }})
  });

  // Lets a bug report show whether the optimization was running.
  function report(value) {
    try {
      host.invoke("host:log", {args: {
        event: "render_optimization", level: "INFO", outcome: "observed",
        message: "Performance optimization: " + value, context: {state: value}
      }}).catch(function () {});
    } catch (_) { /* Logging must not change how the game draws. */ }
  }

  function stop(reason) {
    state = reason;
    if (reason !== "closed") report(reason);
    clearInterval(timer);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("click", onClick, true);
    canvas?.removeEventListener("webglcontextlost", onContextLost);
    try { if (director && sceneEvent) director.off(sceneEvent, check); } catch (_) {}
    // Do not remove a method installed later by another script. A wrapper
    // retained by that script is now a pass-through.
    while (undo.length) {
      try { undo.pop()(); } catch (_) {}
    }
  }

  function onPageHide() { stop("closed"); }
  function onContextLost() { stop("context-lost"); }
  function onClick(event) {
    if (event.target?.closest?.('#gp-overlay [data-mod-focus="changes:apply"]')) {
      stop("mods");
    }
  }

  function replace(target, name, value) {
    const old = Object.getOwnPropertyDescriptor(target, name);
    if (old && (!old.configurable || !old.writable)) throw Error("unavailable");
    Object.defineProperty(target, name, {
      value, configurable: true, writable: true, enumerable: old?.enumerable ?? false
    });
    undo.push(function () {
      if (target[name] !== value) return;
      if (old) Object.defineProperty(target, name, old);
      else Reflect.deleteProperty(target, name);
    });
  }

  // Detect a changed engine and pre-existing wrappers. A game update that
  // leaves these functions alone keeps the optimization.
  function matches(fn, length, signature) {
    if (typeof fn !== "function") return false;
    const text = Function.prototype.toString.call(fn);
    if (text.length !== length) return false;
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return (hash >>> 0) === signature;
  }

  function scriptFree(full) {
    if (window.__GE_PLUS__) return false;
    if (!config.hasGpNext) return !window.gpNext;
    const gp = window.gpNext;
    if (!gp?.mods?.status || !gp.status) return false;
    const mods = gp.mods.status();
    if (!Array.isArray(mods) || mods.length) return false;
    if (!full) return true;
    const status = gp.status();
    return Array.isArray(status?.packs) && !status.packs.some(p => p?.meta?.js) &&
      Array.isArray(status.errors) && !status.errors.length;
  }

  const program = "../res/effects/highLight|sprite-vs:vert|sprite-fs:frag";
  const widths = [2, 25, 1, 4, 8, 11];
  // The only tested highLight pass uses standard alpha blending. Treat any
  // other material state (including alternate shader variants) as a miss.
  function standardPass(pass) {
    const flags = pass?.defines;
    const targets = pass?.blendState?.targets;
    const t = targets?.[0];
    return flags && !flags.USE_LOCAL && !flags.USE_INSTANCING && !flags.TWO_COLORED &&
      !flags.SAMPLE_FROM_RT && !flags.USE_TILING && !flags.USE_PIXEL_ALIGNMENT &&
      !flags.CC_USE_EMBEDDED_ALPHA && !flags.USE_ALPHA_TEST && !flags.IS_GRAY &&
      !flags.USE_WAVE && !flags.USE_CAUSTIC && pass.program === program && !!pass._shader &&
      targets?.length === 1 && t?.blend && t.blendSrc === 2 && t.blendDst === 4 &&
      t.blendSrcAlpha === 1 && t.blendDstAlpha === 4 && t.blendEq === 0 &&
      t.blendAlphaEq === 0 && t.blendColorMask === 15;
  }
  // Compare the six live uniform blocks by bits, not a material's identity or
  // hash. The WebGL driver's padding between blocks can vary across devices.
  function sameInputs(a, b) {
    if (!standardPass(a) || !standardPass(b) || !Number.isInteger(a.hash) ||
        a.hash !== b.hash || a._shader !== b._shader || a._shaderInfo !== b._shaderInfo)
      return false;
    const x = a._blocksInt, y = b._blocksInt;
    if (x?.length !== widths.length || y?.length !== widths.length) return false;
    for (let i = 0; i < widths.length; i++) {
      const left = x[i], right = y[i];
      if (!(left instanceof Int32Array) || !(right instanceof Int32Array) ||
          left.length !== widths[i] || right.length !== widths[i]) return false;
      for (let j = 0; j < left.length; j++) if (left[j] !== right[j]) return false;
    }
    const da = a._descriptorSet, db = b._descriptorSet;
    const first = a._shaderInfo?.samplerTextures;
    if (!da || !db || first?.length !== 2) return false;
    for (let i = 0; i < first.length; i++) {
      const binding = i + 6;
      if (first[i].binding !== binding || first[i].count !== 1 ||
          da.getTexture(binding, 0) !== db.getTexture(binding, 0) ||
          da.getSampler(binding, 0) !== db.getSampler(binding, 0)) return false;
    }
    return true;
  }

  function ordinaryBody(display) {
    return display?._armatureName === "BasicZombie" && display.node?.name === "Body" &&
      display.node.parent?.name === "BasicZOMBIE";
  }

  // Keep the original draw order. One 1024² ASTC scratch texture lets the
  // engine batch adjacent normal and fire peas. No file or source image edits.
  // The ordinary pea occupies x=456..502, y=320..362 of a 512² sheet. Copy
  // complete 4x4 blocks with a filtering border to unused space on the other
  // sheet. Still check all live UVs; atlas layouts can change independently.
  function createPeaAtlas(cc, batcher, Display, eligible) {
    const after = cc.Director?.EVENT_AFTER_DRAW;
    if (!cc.Texture2D || !after) return null;
    const plainId = "74e13133-a9d5-410c-a555-3ddb8a88947c@6c48a";
    const fireId = "963954f2-af66-4415-9d84-86b36b1ad090@6c48a";
    let plain, fire, sheet, backing, disabled = false, count = 0;
    const views = new Set(), meshes = new Set();

    function source(texture, size) {
      const gpu = texture?.getGFXTexture(), info = texture?.getGFXSampler()?.info;
      const data = texture?.image?.data;
      if (texture instanceof cc.Texture2D && texture.isValid && texture.isCompressed &&
          texture.getPixelFormat() === 89 && gpu?.format === 89 &&
          gpu.width === size && gpu.height === size && gpu.levelCount === 1 &&
          info?.minFilter === 2 && info.magFilter === 2 && info.mipFilter === 0 &&
          info.addressU === 2 && info.addressV === 2 && info.addressW === 2 &&
          data instanceof Uint8Array && data.length === size * size) return data;
      return null;
    }

    function prepare() {
      const small = source(plain, 512), large = source(fire, 1024);
      if (!small || !large) return;
      const bytes = large.slice();
      // ASTC 4x4 has 16 bytes per block. Use the ImageAsset view, which
      // already excludes the ASTC file header.
      for (let row = 0; row < 13; row++) {
        const begin = 316 * 512 + 452 * 4 + row * 2048;
        bytes.set(small.subarray(begin, begin + 14 * 16), 380 * 1024 + 388 * 4 + row * 4096);
      }
      const atlas = new cc.Texture2D();
      try {
        atlas.setFilters(2, 2);
        atlas.setMipFilter(0);
        atlas.setWrapMode(2, 2, 2);
        atlas.setAnisotropy(0);
        atlas.reset({width: 1024, height: 1024, format: 89, mipmapLevel: 1});
        atlas.uploadData(bytes);
        const gpu = atlas.getGFXTexture();
        if (gpu?.format === 89 && gpu.width === 1024 && gpu.height === 1024 &&
            gpu.levelCount === 1 && atlas.getGFXSampler() === fire.getGFXSampler() &&
            atlas.getGFXSampler() === plain.getGFXSampler()) {
          backing = new WeakSet([small, large, plain.getGFXTexture(), fire.getGFXTexture()]);
          sheet = atlas;
        }
      } finally {
        if (!sheet) atlas.destroy();
      }
    }

    // The CPU view has to survive until the engine uploads its buffers.
    // The inverse is exact for the four dyadic UVs admitted below.
    function restore() {
      for (const vb of views) {
        for (let i = 3; i < 36; i += 9) {
          vb[i] = (vb[i] + 1 / 16) * 2;
          vb[i + 1] = (vb[i + 1] - 1 / 16) * 2;
        }
      }
      views.clear();
      for (const buffer of meshes) {
        try { buffer.setDirty(); } catch (_) { disabled = true; }
      }
      meshes.clear();
    }

    function endFrame() {
      try {
        if (views.size) restore();
        // Prepare between frames only, and only for dense mixed volleys.
        if (!sheet && !disabled && count >= 64 && plain && fire) {
          prepare();
          if (!sheet) disabled = true;
        }
      } catch (_) { disabled = true; }
      if (!sheet) plain = fire = null;
      count = 0;
    }

    function clear() {
      if (views.size) restore();
      const old = sheet;
      sheet = plain = fire = backing = null;
      count = 0;
      disabled = false;
      if (old) {
        try { old.destroy(); } catch (_) { /* Context may already be gone. */ }
      }
    }
    director.on(after, endFrame);
    director.on(sceneEvent, clear);
    undo.push(function () {
      director.off(after, endFrame);
      director.off(sceneEvent, clear);
      // A conflict can be detected in the middle of a synchronous frame.
      // Let already submitted batches finish before restoring their UVs.
      if (sheet && (state === "fallback" || state === "conflict")) {
        Promise.resolve().then(clear);
      } else {
        clear();
      }
    });

    return function remap(display, buffer, n, texture, material) {
      if (disabled || n !== 6 || !(display instanceof Display) || display._enableBatch !== true ||
          display.stencilStage !== 0 || display.premultipliedAlpha !== false ||
          display._drawList?.length !== 1 || !eligible(display, material) ||
          material.owner !== display || material.parent !== display._customMaterial ||
          !standardPass(material.passes[0])) return null;
      const item = display._drawList.data[0];
      if (item?.texture !== texture || item.material !== material ||
          item.indexCount !== 6 || item.indexOffset !== 0) return null;
      const normal = texture?._uuid === plainId;
      const name = display.node.name;
      if (normal ? name !== "Pea0PRJ" :
          texture?._uuid !== fireId || (name !== "PeaFireBluePRJ" && name !== "PeaFireYellowPRJ"))
        return null;
      if (!sheet) {
        if (normal) plain = texture;
        else fire = texture;
        count++;
        return null;
      }
      if (!sheet.isValid || !texture.isValid || (normal ? plain : fire) !== texture ||
          !backing.has(texture.image?.data) || !backing.has(texture.getGFXTexture()) ||
          sheet.getGFXSampler() !== texture.getGFXSampler()) return null;
      const data = display.renderData, chunk = data?.chunk, vb = chunk?.vb;
      if (!(vb instanceof Float32Array) || vb.length !== 36 || data.floatStride !== 9 ||
          data.vertexCount !== 4 || data.indexCount !== 6 || vb.buffer !== buffer.vData?.buffer ||
          vb.byteOffset !== buffer.vData.byteOffset + chunk.vertexOffset * 36 ||
          typeof buffer.setDirty !== "function") return null;
      // Keep the same UV/texture pair on repeat submissions. Ask the engine
      // to flush the previous batch instead of sharing its per-pea tint.
      if (batcher._currTexture === sheet.getGFXTexture() &&
          batcher._middlewareEnableBatch === true &&
          !sameInputs(material.passes[0], batcher._currMaterial?.passes?.[0])) {
        batcher._middlewareEnableBatch = false;
      }
      if (!normal) {
        // The copied rectangle plus two texels must be disjoint from the
        // entire fire-pea quad. Otherwise sample its original texture.
        let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
        for (let i = 3; i < 36; i += 9) {
          const u = vb[i], v = vb[i + 1];
          x0 = Math.min(x0, u); x1 = Math.max(x1, u);
          y0 = Math.min(y0, v); y1 = Math.max(y1, v);
        }
        return x1 < 386 / 1024 || x0 > 446 / 1024 || y1 < 378 / 1024 || y0 > 434 / 1024
          ? sheet : null;
      }
      if (views.has(vb)) return sheet;
      for (let i = 3; i < 36; i += 9) {
        if ((vb[i] !== 456 / 512 && vb[i] !== 502 / 512) ||
            (vb[i + 1] !== 320 / 512 && vb[i + 1] !== 362 / 512)) return null;
      }
      buffer.setDirty();
      meshes.add(buffer);
      views.add(vb);
      for (let i = 3; i < 36; i += 9) {
        vb[i] = vb[i] / 2 - 1 / 16;
        vb[i + 1] = vb[i + 1] / 2 + 1 / 16;
      }
      return sheet;
    };
  }

  function install(cc, materials, batcher) {
    const Display = cc.dragonBones?.ArmatureDisplay;
    const proto = Display?.prototype;
    const assembler = Display?.Assembler?.getAssembler?.();
    const update = assembler?.updateRenderData;
    const render = proto?._render;
    const assign = proto?.updateMaterial;
    const blend = proto?.getMaterialForBlend;
    const share = proto?.setSharedMaterial;
    const notify = proto?._onMaterialModified;
    const dirty = proto?.markForUpdateRenderData;
    const template = proto?.getMaterialTemplate;
    const clear = proto?._cleanMaterialCache;
    const property = Object.getOwnPropertyDescriptor(proto, "customMaterial");
    const commit = batcher.commitMiddleware;
    const flush = batcher.mergeBatchesForMiddleware;
    const reset = batcher.resetRenderStates;
    const merge = batcher.autoMergeBatches;
    const batcherPrototype = Object.getPrototypeOf(batcher);
    if (!matches(template, 118, 0xf1310bb5) || !matches(clear, 100, 0x5edac935) ||
        !property?.configurable || !matches(property.get, 39, 0x1a73d3d9) ||
        !matches(property.set, 88, 0xdc822afb) || !matches(dirty, 140, 0x24d51cff) ||
        !matches(update, 1837, 0xd4da4633) || !matches(render, 408, 0x9afa0300) ||
        !matches(assign, 146, 0x19f82284) || !matches(blend, 304, 0x0a3fcc69) ||
        !matches(share, 194, 0x91ca4439) || !matches(notify, 142, 0x18637bed) ||
        !matches(commit, 752, 0x406f3e88) || !matches(flush, 813, 0xea3b8bf1) ||
        !matches(reset, 215, 0x52fef3d4) || !matches(merge, 1135, 0x6d66ec71) ||
        batcherPrototype.commitMiddleware !== commit || Object.prototype.hasOwnProperty.call(batcher, "commitMiddleware")) return false;

    function eligible(display, material) {
      if (!material || material.effectAsset !== materials.addColorEffect ||
          !material.effectAsset || !material.isValid || material.passes?.length !== 1 ||
          !display.isValid || !display.node?.activeInHierarchy || display.debugBones ||
          display._assembler !== assembler ||
          Object.prototype.hasOwnProperty.call(display, "customMaterial") ||
          display.getMaterialTemplate !== template || display._cleanMaterialCache !== clear ||
          display._render !== render || display.getMaterialForBlend !== getBlend ||
          display.updateMaterial !== assign) return false;
      const name = display.node.name;
      return (name === "Pea0PRJ" && display._armatureName === "pea0") ||
        (name === "PeaFireYellowPRJ" && display._armatureName === "YellowPeaPrj") ||
        (name === "PeaFireBluePRJ" && display._armatureName === "BluePeaPrj") ||
        ordinaryBody(display);
    }

    // Only keep the single blend instance when *all* inputs still match
    // what the game just wrote. Never short-circuit shouldMaterial, which
    // also updates armor and reads stateful getters. No cross-pool cache.
    function reusable(display, material) {
      if (!material || display._customMaterial !== material ||
          display._materials?.[0] !== material || !display._materialInstances ||
          display._materialInstances[0] || display.setSharedMaterial !== share ||
          display.markForUpdateRenderData !== dirty || display._onMaterialModified !== notify ||
          !eligible(display, material)) return false;
      const cache = display._materialCache;
      let child;
      for (const key in cache) {
        if (key !== "2/4") return false;
        child = cache[key];
      }
      if (!child?.isValid || child.owner !== display || child.parent !== material ||
          child.passes?.length !== 1 || child.effectAsset !== material.effectAsset) return false;
      const base = material.passes[0], instance = child.passes[0];
      return instance?._parent === base && instance.defines?.USE_LOCAL === false &&
        sameInputs(base, instance);
    }

    // Wrap just the setter. onEnable, onRestore and explicit cache resets
    // still invoke the engine's unmodified updateMaterial, even after pooling.
    function setMaterial(material) {
      if (state === "active" && inBattle) {
        let hit = false;
        try { hit = reusable(this, material); } catch (_) { stop("fallback"); }
        if (hit) {
          share.call(this, material, 0);
          dirty.call(this);
          return;
        }
      }
      return property.set.apply(this, arguments);
    }

    // The engine repopulates this table on demand. Always read the current
    // table so invalidation, pool reuse and material changes stay visible.
    function getBlend(source, destination) {
      if (state === "active" && inBattle && destination === 4) {
        const cache = this._materialCache;
        const found = source === 2 ? cache?.["2/4"] : source === 1 ? cache?.["1/4"] : null;
        if (found) return found;
      }
      return blend.apply(this, arguments);
    }

    function packet(display, material, texture) {
      if (!(display instanceof Display) || !ordinaryBody(display) ||
          display._enableBatch !== false || display.stencilStage !== 0 ||
          display._drawList?.length !== 1 || !eligible(display, material) ||
          material.owner !== display || !material.parent?.isValid ||
          material.parent !== display._customMaterial) return null;
      const item = display._drawList.data[0], pass = material.passes[0];
      const defs = pass?.defines;
      if (item?.texture !== texture || item.material !== material ||
          item.indexOffset !== 0 || defs?.USE_LOCAL !== false ||
          pass._parent !== material.parent.passes[0]) return null;
      return pass;
    }

    function adjacent(display, buffer, start, count, texture, material) {
      const last = batcher._currComponent;
      if (!last || last === display || !ordinaryBody(display) ||
          batcher._currIsMiddleware !== true || batcher._middlewareEnableBatch !== false ||
          batcher._middlewareBuffer !== buffer || !buffer || batcher._currStaticRoot ||
          batcher._currTransform !== last.node || batcher._currLayer !== display.node.layer ||
          !Number.isSafeInteger(batcher._middlewareIndexCount) || batcher._middlewareIndexCount % 3 ||
          !Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(count) ||
          count <= 0 || count % 3 || batcher._middlewareIndexCount <= 0 ||
          batcher._middlewareIndexStart + batcher._middlewareIndexCount !== start ||
          batcher._currMaterial?.hash !== material?.hash || !Number.isInteger(material?.hash) ||
          assembler.updateRenderData !== update || batcher.mergeBatchesForMiddleware !== flush ||
          batcher.resetRenderStates !== reset) return false;
      const b = packet(display, material, texture);
      if (!b || display._drawList.data[0].indexCount !== count) return false;
      const a = packet(last, batcher._currMaterial, texture);
      return a &&
        batcher._currTexture === texture.getGFXTexture() &&
        batcher._currSampler === texture.getGFXSampler() && sameInputs(a, b);
    }

    const remap = sceneEvent && createPeaAtlas(cc, batcher, Display, eligible);
    function submit(display, buffer, start, count, texture, material, enabled) {
      if (state === "active" && batcherPrototype.commitMiddleware !== commit) {
        stop("conflict");
        const next = batcherPrototype.commitMiddleware;
        if (typeof next === "function" && next !== submit) return next.apply(this, arguments);
      }
      if (state === "active" && inBattle && enabled === true && this === batcher &&
          remap && batcher.commitMiddleware === submit) {
        let atlas;
        try { atlas = remap(display, buffer, count, texture, material); }
        catch (_) { stop("fallback"); }
        if (atlas) return commit.call(this, display, buffer, start, count, atlas, material, enabled);
      }
      if (state === "active" && inBattle && enabled === false && this === batcher &&
          batcher.commitMiddleware === submit) {
        try {
          if (adjacent(display, buffer, start, count, texture, material)) {
            // Both use world-space vertices. Extend only a contiguous range,
            // preserving submission order, every vertex and every index.
            batcher._middlewareIndexCount += count;
            return;
          }
        } catch (_) { stop("fallback"); }
      }
      return commit.apply(this, arguments);
    }

    intact = () => Object.getOwnPropertyDescriptor(proto, "customMaterial")?.set === setMaterial &&
      Object.getOwnPropertyDescriptor(proto, "customMaterial")?.get === property.get &&
      proto.getMaterialTemplate === template && proto._cleanMaterialCache === clear &&
      proto.updateMaterial === assign && proto.markForUpdateRenderData === dirty &&
      proto.getMaterialForBlend === getBlend && proto._render === render &&
      proto.setSharedMaterial === share && proto._onMaterialModified === notify &&
      assembler.updateRenderData === update && director.root?.batcher2D === batcher &&
      batcher.commitMiddleware === submit && batcherPrototype.commitMiddleware === commit &&
      batcher.mergeBatchesForMiddleware === flush && batcher.resetRenderStates === reset;
    Object.defineProperty(proto, "customMaterial", {...property, set: setMaterial});
    undo.push(function () {
      const current = Object.getOwnPropertyDescriptor(proto, "customMaterial");
      if (current?.set === setMaterial) {
        Object.defineProperty(proto, "customMaterial", {...current, set: property.set});
      }
    });
    replace(proto, "getMaterialForBlend", getBlend);
    replace(batcher, "commitMiddleware", submit);
    return true;
  }

  function check() {
    try {
      if (state === "active") {
        const playing = director.getScene()?.name === "inGameScene";
        if (!intact() || !scriptFree(playing !== inBattle)) return stop("conflict");
        inBattle = playing;
        return;
      }
      if (state !== "waiting") return;
      if (++attempts > 240) return stop("timeout");
      const system = window.System;
      if (!system?.get || !system.resolve || !window.cc?.director?.root) return;
      const cc = system.get(system.resolve("cc"));
      const materials = system.get("chunks:///_virtual/Materials.ts")?.materialRes;
      const scene = cc?.director?.getScene()?.name;
      if (!materials || (scene !== "mainScene" && scene !== "inGameScene")) return;
      if (config.hasGpNext && (!window.gpNext?.mods?.status || !window.gpNext.status)) return;
      if (!scriptFree(true)) return stop("mods");
      director = cc.director;
      sceneEvent = cc.Director?.EVENT_AFTER_SCENE_LAUNCH;
      if (cc.VERSION !== "3.8.4" || !director.root.batcher2D ||
          !install(cc, materials, director.root.batcher2D)) return stop("unsupported");
      inBattle = scene === "inGameScene";
      state = "active";
      report(state);
      canvas = document.getElementById("GameCanvas");
      canvas?.addEventListener("webglcontextlost", onContextLost);
      window.addEventListener("click", onClick, true);
      if (sceneEvent) director.on(sceneEvent, check);
      clearInterval(timer);
      timer = setInterval(check, 1500);
    } catch (_) { stop("fallback"); }
  }

  window.addEventListener("pagehide", onPageHide);
  timer = setInterval(check, 500);
})();
