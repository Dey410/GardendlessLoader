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
  const parts = {images: "unsupported", dialogue: "unsupported"};
  Object.defineProperty(window, "__gardendlessRendering", {
    value: Object.freeze({get state() { return state; }})
  });

  // Lets a bug report show which optimizations were running. "active" alone
  // covers drawing. Images and dialogue are checked, and logged, separately.
  function report(value) {
    const active = value === "active";
    try {
      host.invoke("host:log", {args: {
        event: "render_optimization", level: "INFO", outcome: "observed",
        message: "Performance optimization: " + value +
          (active ? ", images " + parts.images + ", dialogue " + parts.dialogue : ""),
        context: active ? {state: value, ...parts} : {state: value}
      }}).catch(function () {});
    } catch (_) { /* Logging must not change how the game draws. */ }
  }

  function note(part, value) {
    if (parts[part] === value) return;
    parts[part] = value;
    if (state === "active") report(state);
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
    // Reload the few remaining native players as soon as someone starts a
    // mod change. Do not block the UI or wait until a script is activated.
    if (dialogue && event.target?.closest?.(
      '#gp-overlay [data-mod-focus^="import:"], #gp-overlay [data-mod-focus$=":toggle"]'
    )) dialogue.restore();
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
    return text.length === length && fingerprint(text) === signature;
  }

  function fingerprint(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return hash >>> 0;
  }

  // Mods without scripts only carry JSON data. They cannot add images or audio,
  // so they keep every optimization. trim() still checks each image itself.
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

  const plainId = "74e13133-a9d5-410c-a555-3ddb8a88947c@6c48a";
  const fireId = "963954f2-af66-4415-9d84-86b36b1ad090@6c48a";

  // Release only the source image of a verified, already uploaded ASTC.
  // Keep Cocos dynamic atlases and the two pea source sheets intact.
  function scheduleImageCleanup(cc) {
    const am = cc?.assetManager, assets = am?.assets;
    const deps = am?.dependUtil, manager = am?._releaseManager;
    const T = cc?.Texture2D, I = cc?.ImageAsset;
    const valid = cc?.isValid || cc?.cclegacy?.isValid || window.cc?.isValid;
    const assign = T?.prototype?._assignImage, gpu = T?.prototype?.getGFXTexture;
    const dec = I?.prototype?.decRef, add = I?.prototype?.addRef;
    const get = deps?.getDeps, release = manager?.tryRelease;
    const free = manager?._free, destroy = I?.prototype?.destroy;
    if (!assets || !sceneEvent || typeof valid !== "function" ||
        !matches(free, 493, 0x413d6aa2) || !matches(destroy, 213, 0xd00cdec9) ||
        !matches(assign, 191, 0xe4c62f1d) || !matches(gpu, 39, 0x8c24f46e) ||
        !matches(get, 69, 0x1daeedf9) || !matches(dec, 119, 0x3120f24a) ||
        !matches(add, 35, 0xfe5e17a0) || !matches(release, 180, 0x18fd47ce)) return;
    const idPattern = /^(?:[a-f0-9]{9}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/;
    let failed = false, released = 0;
    function trim(t) {
      if (Object.getPrototypeOf(t) !== T.prototype || !valid(t, true) || !t.loaded || !(t.refCount > 0) ||
          !t.isCompressed || t._assignImage !== assign || t.getGFXTexture !== gpu ||
          !t._uuid || assets.get(t._uuid) !== t || t.mipmaps?.length !== 1 ||
          t._generatedMipmaps?.length !== 1) return;
      const image = t.image;
      if (!image || Object.getPrototypeOf(image) !== I.prototype ||
          image !== t._generatedMipmaps[0] || !valid(image, true) ||
          !image.loaded || image.refCount !== 1 || image.decRef !== dec ||
          image.addRef !== add || image.destroy !== destroy || image._native !== ".astc") return;

      const id = image._uuid;
      if (!idPattern.test(id) || t._uuid === plainId || t._uuid === fireId ||
          t._uuid !== id + "@6c48a" || assets.get(id) !== image ||
          image.nativeUrl !== "assets/resources/native/" + id.slice(0, 2) + "/" + id + ".astc" ||
          manager._dontDestroyAssets?.includes(id)) return;
      const data = image.data;
      if (!(data instanceof Uint8Array) || data.byteLength < 65536) return;
      const actual = t.getGFXTexture();
      const fmt = t.getPixelFormat();
      const block = fmt === 89 ? 4 : fmt === 93 ? 6 : fmt === 96 ? 8 : 0;
      const device = cc.director.root.device;
      const maxSize = device.capabilities?.maxTextureSize;
      if (!block || !actual?.getTextureHandle?.() || !(device.getFormatFeatures?.(fmt) & 2) ||
          !(t.width > 0 && t.width <= maxSize && t.height > 0 && t.height <= maxSize) ||
          actual.levelCount !== 1 || actual.format !== fmt ||
          actual.width !== t.width || actual.height !== t.height ||
          image.width !== t.width || image.height !== t.height || image.format !== fmt ||
          data.byteLength !== Math.ceil(t.width / block) * Math.ceil(t.height / block) * 16)
        return;
      const refs = deps.getDeps(t._uuid);
      if (!Array.isArray(refs) || refs.length !== 1 || refs[0] !== id ||
          !Object.isExtensible(refs) || !Object.getOwnPropertyDescriptor(refs, "length")?.writable ||
          !Object.getOwnPropertyDescriptor(refs, "0")?.configurable ||
          deps.getDeps(id)?.length !== 0 || deps.getDeps(t._uuid) !== refs) return;
      // This is the single-edge case of Cocos's native post-upload release.
      // No forced destruction. A newly acquired reference still prevents release.
      refs.pop();
      try {
        image.decRef();
        released += data.byteLength;
      } catch (error) {
        if (valid(image, true) && assets.get(id) === image && refs.length === 0) {
          if (image.refCount === 0) image.addRef();
          refs.push(id);
        }
        throw error;
      }
    }

    let first, late;
    function sweep() {
      try {
        if (failed || state !== "active" || document.hidden || director.isPaused?.() ||
            cc.macro?.CLEANUP_IMAGE_CACHE || !intact() || !scriptFree(true) ||
            am.dependUtil !== deps || am._releaseManager !== manager ||
            deps.getDeps !== get || manager.tryRelease !== release || manager._free !== free ||
            cc.assetManager !== am || am.assets !== assets ||
            director.root?.device?.gl?.isContextLost?.() !== false) return;
        assets.forEach(t => {
          if (t instanceof T) trim(t);
        });
      } catch (_) {
        failed = true;
        note("images", "failed");
      }
    }
    // Log what was actually released, not what was attempted.
    function settle() {
      sweep();
      if (failed || state !== "active" || document.hidden || director.isPaused?.()) return;
      note("images", released ? "active" : "skipped");
    }
    function cancel() {
      clearTimeout(first);
      clearTimeout(late);
    }
    function schedule() {
      cancel();
      if (failed || state !== "active") return;
      const name = director.getScene()?.name;
      if (name !== "mainScene" && name !== "inGameScene") return;
      first = setTimeout(sweep, 350);
      late = setTimeout(settle, 2000);
    }
    director.on(sceneEvent, schedule);
    undo.push(function () {
      cancel();
      director.off(sceneEvent, schedule);
    });
    parts.images = "waiting";
    schedule();
  }

  // Keep the original draw order. One 1024² ASTC scratch texture lets the
  // engine batch adjacent normal and fire peas. No file or source image edits.
  // The ordinary pea occupies x=456..502, y=320..362 of a 512² sheet. Copy
  // complete 4x4 blocks with a filtering border to unused space on the other
  // sheet. Still check all live UVs; atlas layouts can change independently.
  function createPeaAtlas(cc, batcher, Display, eligible) {
    const after = cc.Director?.EVENT_AFTER_DRAW;
    if (!cc.Texture2D || !after) return null;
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

  // Only the audited NPC dialogue arrays use AudioSource.clip + play() by URL.
  // Combat cues, action sounds, music and immediate opening lines load normally.
  // Never read GP preferences, choose a line, advance a flow or start playback.
  let dialogue;
  function plainStartup() {
    const timeline = window.__PVZGE_STARTUP_TIMELINE__;
    if (!config.hasGpNext || !window.__TAURI_INTERNALS__ || window.__GE_PLUS__ ||
        window.__PVZGE_LITE_RUNTIME__?.edition !== "lite" ||
        timeline?.version !== 1 || !Array.isArray(timeline.marks)) return false;
    const order = ["gp-next:local-sync:end", "gp-next:candidate:end", "gp-next:data-apply:end",
      "gp-next:save-backup:end", "cocos-game-init-complete", "first-scene-launched"];
    let index = 0;
    for (const mark of timeline.marks) {
      if (typeof mark?.name !== "string" || mark.name.startsWith("gp-next:js-import-startup:") ||
          (mark.name.startsWith("gp-next:runtime-activate:") && mark.details?.hasScripts !== false)) {
        return false;
      }
      if (mark.name === order[index]) index++;
    }
    return index === order.length && (!window.gpNext?.mods?.status || scriptFree(false));
  }

  function prepareDialogue(cc, system) {
    const am = cc.assetManager, dl = am?.downloader, handlers = dl?._downloaders;
    const original = handlers?.[".m4a"];
    const NPC = system.get("chunks:///_virtual/NPC.ts")?.NPC;
    const actors = system.get("chunks:///_virtual/NPC_Controller.ts");
    const language = system.get("chunks:///_virtual/MultiLanguage.ts")?.MultiLanguage;
    if (cc.VERSION !== "3.8.4" || !plainStartup() || !actors || !language ||
        !cc.Director?.EVENT_BEFORE_UPDATE ||
        !window.AudioContext || cc.AudioClip?.AudioType?.WEB_AUDIO !== 1 ||
        !matches(original, 175, 0x0a4f4d49) ||
        !matches(cc.AudioSource?.prototype?._syncPlayer, 494, 0xa87de9cf) ||
        !matches(cc.AudioSource?.prototype?.play, 445, 0x2e80e3c6) ||
        !matches(cc.AudioClip.prototype.getDuration, 81, 0xc54ed356) ||
        !matches(cc.AudioClip.prototype.destroy, 163, 0x9a44f056) ||
        !matches(Object.getOwnPropertyDescriptor(cc.AudioClip.prototype, "_nativeAsset")?.set,
          140, 0x876d88d5) ||
        !matches(NPC?.prototype?.playSaySounds, 122, 0xe773fb78) ||
        !matches(actors.NPC_Controller?.prototype?.Getflow, 231, 0x783c806e) ||
        !matches(actors.NPC_Controller?.prototype?.SetFlow, 610, 0x3c887d48)) return null;

    // Serialized durations of 55 M4A lines, verified against both 0.16.31
    // exports. This list deliberately excludes same-step first lines.
    const durations = {
      "0269ea2e-f905-401d-8361-8262f290bafb": 0.552,
      "037943b0-db96-4e06-a8f9-378497015f66": 1.56,
      "0a02fad7-4b96-4ce8-a15b-e52a2adae29f": 1.56,
      "0cf14606-0a2f-450a-8ab9-99d3e4d07048": 3.048,
      "14a64675-1372-4242-80bf-a8da2a326ba7": 1.56,
      "16c498f2-e40f-49ef-bffc-3f2623a0f6a8": 1.488,
      "177cfeae-cd83-4e8c-a7de-5ada4504a595": 3.048,
      "21219292-9a73-4725-84ad-bda01b70d31c": 0.552,
      "32738a23-0020-4ffd-836f-41d68672d341": 1.296,
      "32342ac2-07a9-4d80-add5-e53009d2cb70": 0.552,
      "3eed3d78-495f-49e5-b4d0-5995391c3cf2": 3.048,
      "416ff147-1283-4da4-bab2-4b390285a5b2": 1.56,
      "48d3b1c4-1bae-4bbf-92be-a5186f434b15": 1.56,
      "4afbd06e-ff8c-44ed-9166-156eaab9eb42": 1.56,
      "4f9d436e-7b44-4c2a-9083-adaa8545c5e8": 1.56,
      "519753c6-6d42-41cf-acdf-9df6e8c15d01": 3.048,
      "63e173f2-0568-4914-af3a-a413d4de8435": 1.56,
      "65fd1d27-6d1b-46e5-bc0b-eddd27cbaf40": 0.552,
      "6b4a7259-035b-42b9-9d89-bdab5cfbcdef": 1.584,
      "6d42a11c-9b94-400c-919c-f15e32d33558": 3.048,
      "72e5cbf7-0148-45be-b2cb-c5fae8f725bb": 0.6,
      "757f97cc-05cc-4d82-9775-a62892ebe0af": 3.24,
      "7913e4fd-50d5-438e-9da4-0e81e0c0eefc": 1.56,
      "81f231a2-6c3d-49ee-bd38-7f837659e1c1": 1.56,
      "825cb7ce-cf8a-4397-b32c-3dcfc8eede3d": 0.48,
      "830a7548-5382-4abc-ae6b-a66da5e38c4d": 0.552,
      "8328bc39-c5d2-4805-a4cd-c5713f9ea0d6": 1.56,
      "8742e059-b33a-444a-8ee7-b56c31eb6aee": 1.56,
      "8de7e4cd-807f-4d99-9997-ea5fdbfaff90": 3.048,
      "90b35a92-0f8a-4e49-826c-ace0e2bae17f": 0.552,
      "9fa63ae2-17bf-4aec-a693-f21946100110": 1.584,
      "a204c0a1-124a-4e4f-ab53-260a97b867b0": 1.56,
      "a3f28efa-3d55-4ae6-87f2-535f826cd7a2": 3.048,
      "a6c091ae-699c-4cef-89c5-aff23bbb7107": 1.56,
      "a864329c-2b29-4111-b715-958f568a69f9": 0.624,
      "a9235a89-a989-4bbd-a345-9929271d0908": 0.552,
      "aaef7c4b-1d6b-4ae5-ba93-795a06b5e1cf": 3.072,
      "ad40c992-dc82-49a2-ad70-9564283bc63d": 3.048,
      "ae3424e0-d8c1-4738-b006-58911c823a78": 3.048,
      "af125452-a09b-4f05-b728-efdc54b063dd": 1.56,
      "b641fa72-9b4f-4e67-a4b7-76a241155eb0": 4.44,
      "c343a5df-7463-42dc-a627-be4c0df308bf": 0.552,
      "cc03adc7-ca97-4766-abd9-2fc4ba38cfa6": 0.552,
      "d3ce1b26-cbdd-423e-a374-c68c8e3042ad": 0.552,
      "d9d2d56b-ab9d-4f25-84ec-3f474585ad2c": 3.048,
      "da5d4184-c1b2-4e77-a24c-18e74d2a90ac": 1.56,
      "db6792c9-d40f-4f68-9790-538a1ab0e1d5": 3.048,
      "dbc24b85-aea4-44c1-bd70-29f0e79a6cde": 1.608,
      "dc2de650-5648-402c-80ed-8a383b619f01": 3.24,
      "dd871a31-3ff2-4e02-9794-9238e2c636bc": 0.552,
      "e3aa0ce3-4771-464a-8e95-dc89529aa792": 3.12,
      "e77a0bd8-2ede-4a67-b612-8e3393ce08e1": 1.56,
      "eac006d1-e866-4ae8-9202-5a047031d239": 3.048,
      "ecd923c4-4be6-42f7-ac5f-07d81490ff1d": 0.552,
      "fb505b9b-ec5f-4300-8004-8740481f08b6": 1.608
    };
    const controllerId = "b697cdfd-e783-4f80-abbe-ac197db6cf97";
    const waiting = new Map(), queued = new Set(), inflight = new Set();
    let checked, lastFlow, lastStep, lastLanguage, watching = false;
    const event = cc.Director.EVENT_BEFORE_UPDATE;

    function detach() {
      if (handlers[".m4a"] === download) handlers[".m4a"] = original;
    }

    function download(url, options, done) {
      let descriptor;
      try {
        const name = typeof url === "string" && url.match(/^assets\/resources\/native\/([a-f0-9]{2})\/([a-f0-9-]{36})\.m4a$/);
        const id = name && name[2];
        if (id && durations[id] && !waiting.has(id) && id.startsWith(name[1]) &&
            options?.audioLoadMode === 4 &&
            state === "waiting" && cc.director.getScene()?.name === "splashScene" &&
            handlers[".m4a"] === download && !am.assets.get(id) &&
            (language.currentLanguage === 0 || language.currentLanguage === 1)) {
          const deps = am.dependUtil.getDeps(controllerId);
          if (checked === undefined) {
            checked = plainStartup() && deps?.length === 481 &&
              fingerprint(deps.slice().sort().join(",")) === 0xca177d7d;
          }
          const native = am.dependUtil.getNativeDep(id);
          if (checked && deps.includes(id) && native?.uuid === id && native.bundle === "resources" &&
              native.ext === ".m4a" && native.audioLoadMode === 4) {
            descriptor = {url, type: 1, duration: durations[id], player: null};
            waiting.set(id, descriptor);
          }
        }
      } catch (_) { detach(); }
      if (descriptor) {
        Promise.resolve().then(() => done(null, descriptor));
        return;
      }
      return original.apply(this, arguments);
    }

    // Let Cocos do all I/O, decoding, cache accounting and playback. Metadata
    // alone is enough for AudioSource to load the original URL on a cold miss.
    function pump() {
      while (inflight.size < 2 && queued.size && state !== "closed" && state !== "context-lost") {
        const id = queued.values().next().value;
        queued.delete(id);
        if (inflight.has(id)) continue;
        const pending = waiting.get(id);
        const clip = am.assets.get(id);
        if (!pending || !clip?.isValid || clip._nativeAsset !== pending || clip._player) {
          waiting.delete(id);
          continue;
        }
        inflight.add(id);
        let settled = false;
        // Some older decoders log an error without completing their promise.
        // A failed warm-up must not block the next line or the game.
        const timeout = setTimeout(() => finish(null, null), 5000);
        function finish(error, data) {
          if (settled) {
            if (data?.player !== clip._player) data?.player?.destroy();
            return;
          }
          settled = true;
          clearTimeout(timeout);
          inflight.delete(id);
          try {
            const current = state !== "closed" && state !== "context-lost" &&
              clip.isValid && am.assets.get(id) === clip &&
              clip._nativeAsset === pending && !clip._player;
            if (current && !error && data?.player && data.url === pending.url && data.type === 1) {
              // The native setter links both player references for destruction.
              // Keep the serialized clip duration used by the game.
              clip._nativeAsset = data;
              waiting.delete(id);
            } else {
              // Retain a failed candidate for a later line or explicit restore.
              if (!current) waiting.delete(id);
              if (data?.player !== clip._player) data?.player?.destroy();
            }
          } finally {
            pump();
          }
        }
        try { original.call(dl, pending.url, {audioLoadMode: 4}, finish); }
        catch (error) { finish(error, null); }
      }
    }

    function upcoming() {
      try {
        if (!waiting.size) {
          cc.director.off(event, upcoming);
          watching = false;
          return;
        }
        const control = actors.npc_controller, flow = control?.CurrentFlow;
        const step = control?.CurrentFlowStep;
        const lang = language.currentLanguage;
        if (lang !== 0 && lang !== 1) return restore();
        if (!Array.isArray(flow) || !Number.isInteger(step) || step < 0 ||
            (flow === lastFlow && step === lastStep && lang === lastLanguage)) return;
        lastFlow = flow;
        lastStep = step;
        lastLanguage = lang;
        queued.clear();
        // Look one group further ahead for quick skips. Ignore groups already
        // resident. The pump still admits at most two simultaneous decodes.
        let matched = 0;
        for (let i = step; i < flow.length && i < step + 12; i++) {
          const action = flow[i]?.Action;
          if (!action || /^(NPC_ENTER|NPC_EXIT|START_DIALOG_MUSIC|POINT_AT_.*|GIVE_GEM)$/.test(action)) continue;
          const actor = control.npcs.find(n => n.NPC_Name === flow[i].Character);
          if (!actor || actor.enabled === false) continue;
          let key;
          if (actor.NPC_Name === "zombossicon" || action === "PLAYFUL" || action === "TIRED") {
            const kind = actor.NPC_Name === "zombossicon" ? "Say" : action === "PLAYFUL" ? "Playful" : "Tired";
            // Only predict the bank. The game still chooses its actual line.
            const text = flow[i].Lines?.[lang === 1 ? "zh" : "en"] ?? "";
            if (typeof text !== "string") return;
            const length = Math.round(text.length * (lang === 1 ? 3.1 : 1) / 21);
            key = kind + (length < 2 ? "_Short" : length < 3 ? "_Med" : "_Long");
          } else if (/^SPECIAL(?:[1-9]|1[0-7])$/.test(action)) {
            key = "Special" + action.slice(7).padStart(2, "0");
          } else if (action === "EAT_TACO") key = "Eat_Taco";
          if (!key || !Array.isArray(actor[key])) continue;
          const previous = queued.size;
          for (const clip of actor[key]) if (waiting.has(clip?._uuid)) queued.add(clip._uuid);
          if (queued.size > previous && ++matched === 2) break;
        }
        pump();
      } catch (_) { restore(); }
    }

    function restore() {
      detach();
      if (watching) cc.director.off(event, upcoming);
      watching = false;
      if (parts.dialogue === "active") note("dialogue", "restored");
      if (state === "closed" || state === "context-lost") {
        queued.clear();
        waiting.clear();
        return;
      }
      for (const id of waiting.keys()) queued.add(id);
      pump();
    }
    // True while some lines are still waiting for the dialogue to reach them.
    function ready() {
      if (!waiting.size) return false;
      watching = true;
      cc.director.on(event, upcoming);
      upcoming();
      return watching;
    }
    handlers[".m4a"] = download;
    undo.push(restore);
    return {detach, ready, restore};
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
      if (scene === "preSplashScene" || scene === "splashScene") {
        if (!dialogue) {
          try { dialogue = prepareDialogue(cc, system); } catch (_) { dialogue = false; }
        }
        return;
      }
      if (scene === "mainScene" || scene === "inGameScene") dialogue?.detach?.();
      if (!materials || (scene !== "mainScene" && scene !== "inGameScene")) return;
      if (config.hasGpNext && (!window.gpNext?.mods?.status || !window.gpNext.status)) return;
      if (!scriptFree(true)) return stop("mods");
      director = cc.director;
      sceneEvent = cc.Director?.EVENT_AFTER_SCENE_LAUNCH;
      if (cc.VERSION !== "3.8.4" || !director.root.batcher2D ||
          !install(cc, materials, director.root.batcher2D)) return stop("unsupported");
      inBattle = scene === "inGameScene";
      state = "active";
      // The image optimization must never be a prerequisite for drawing.
      try { scheduleImageCleanup(cc); } catch (_) {}
      try { if (dialogue?.ready?.()) parts.dialogue = "active"; }
      catch (_) { dialogue?.restore?.(); }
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
