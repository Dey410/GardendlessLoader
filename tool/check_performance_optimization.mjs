import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Synthetic stand-ins for Cocos. They skip the engine signature check, which
// only the real engine can pass, except where a case asks for the real one.
const source = fs.readFileSync(
  new URL('../assets/game_bridge/performance_optimization.js', import.meta.url),
  'utf8',
);
const simulated = source.replace(
  'if (typeof fn !== "function") return false;',
  'if (typeof fn !== "function") return false; if (known.has(fn)) return true;',
);
assert.notEqual(source, simulated);

const shader = {}, effect = {}, texture = {getGFXTexture: () => 1, getGFXSampler: () => 2};
const shaderInfo = {samplerTextures: [{binding: 6, count: 1}, {binding: 7, count: 1}]};
const pass = () => ({
  program: '../res/effects/highLight|sprite-vs:vert|sprite-fs:frag', hash: 42,
  _shader: shader, _shaderInfo: shaderInfo, defines: {USE_LOCAL: false},
  blendState: {targets: [{
    blend: true, blendSrc: 2, blendDst: 4, blendSrcAlpha: 1, blendDstAlpha: 4,
    blendEq: 0, blendAlphaEq: 0, blendColorMask: 15,
  }]},
  _blocksInt: [2, 25, 1, 4, 8, 11].map((n) => new Int32Array(n)),
  _descriptorSet: {getTexture: (i) => i, getSampler: (i) => i},
});

function world({optimize = true, code = simulated, change} = {}) {
  const listeners = new Map(), events = new Map(), logs = [], buffer = {};
  let timer = null;
  const target = {
    addEventListener: (type, cb) => listeners.set(type, cb),
    removeEventListener: (type) => listeners.delete(type),
  };
  const assembler = {updateRenderData() {}};
  class Display {
    static Assembler = {getAssembler: () => assembler};
    constructor(name = 'Body', armature = 'BasicZombie') {
      Object.assign(this, {
        isValid: true, stencilStage: 0, resets: 0, _enableBatch: false, _assembler: assembler,
        _armatureName: armature, _materialInstances: [], _materials: [],
        node: {name, layer: 2, activeInHierarchy: true, parent: {name: 'BasicZOMBIE'}},
      });
      this.customMaterial = {isValid: true, effectAsset: effect, passes: [pass()]};
      this.child = this.getMaterialForBlend(2, 4);
      this._drawList = {length: 1, data: [{texture, material: this.child, indexOffset: 0, indexCount: 6}]};
    }
    get customMaterial() { return this._customMaterial; }
    set customMaterial(value) {
      this._customMaterial = value;
      this.updateMaterial();
      this.markForUpdateRenderData();
    }
    setSharedMaterial(material, index) { this._materials[index] = material; }
    _onMaterialModified() {}
    markForUpdateRenderData() {}
    getMaterialTemplate() { return this._customMaterial; }
    _cleanMaterialCache() { this._materialCache = {}; this.resets++; }
    updateMaterial() { this.setSharedMaterial(this.customMaterial, 0); this._cleanMaterialCache(); }
    _render() {}
    getMaterialForBlend(s, d) {
      const parent = this.customMaterial;
      return (this._materialCache[s + '/' + d] ??= {
        owner: this, parent, effectAsset: effect, isValid: true, hash: 42,
        passes: [{...pass(), _parent: parent.passes[0]}],
      });
    }
  }
  class Batcher {
    submissions = 0;
    commitMiddleware(display, mesh, start, count, tex, material, enabled) {
      this.couldMerge = this._middlewareEnableBatch;
      this.submissions++;
      Object.assign(this, {
        _currComponent: display, _currMaterial: material, _currLayer: display.node.layer,
        _currTransform: display.node, _currIsMiddleware: true, _currTexture: tex.getGFXTexture(),
        _currSampler: tex.getGFXSampler(), _middlewareBuffer: mesh, _middlewareIndexStart: start,
        _middlewareIndexCount: count, _middlewareEnableBatch: enabled,
      });
    }
    mergeBatchesForMiddleware() {}
    resetRenderStates() {}
    autoMergeBatches() {}
  }
  const batcher = new Batcher(), proto = Display.prototype;
  const director = {
    root: {batcher2D: batcher},
    getScene: () => ({name: 'inGameScene'}),
    on: (type, cb) => events.set(type, (events.get(type) ?? new Set()).add(cb)),
    off: (type, cb) => events.get(type)?.delete(cb),
  };
  const cc = {
    VERSION: '3.8.4', director, dragonBones: {ArmatureDisplay: Display},
    Director: {EVENT_AFTER_SCENE_LAUNCH: 'scene', EVENT_AFTER_DRAW: 'draw'},
  };
  const window = {
    ...target, cc,
    __gardendlessHost: {
      config: {performanceOptimizationEnabled: optimize, hasGpNext: true, gpNextCompatible: true},
      invoke: async (command, {args}) => { logs.push([command, args.event, args.context.state]); },
    },
    gpNext: {mods: {status: () => []}, status: () => ({packs: [], errors: []})},
    System: {
      resolve: (id) => id,
      get: (id) => (id === 'cc' ? cc : {materialRes: {addColorEffect: effect}}),
    },
  };
  const known = new Set([assembler.updateRenderData]);
  for (const p of [proto, Batcher.prototype]) {
    for (const d of Object.values(Object.getOwnPropertyDescriptors(p))) {
      for (const fn of [d.value, d.get, d.set]) if (fn) known.add(fn);
    }
  }
  const before = Object.getOwnPropertyDescriptors(proto);
  const w = {
    window, cc, batcher, proto, Display, Batcher, logs,
    state: () => window.__gardendlessRendering?.state,
    tick: () => timer?.(),
    fire(type, arg) {
      listeners.get(type)?.(arg);
      for (const cb of [...(events.get(type) ?? [])]) cb(arg);
    },
    submit: (d, start, count = 6) =>
      batcher.commitMiddleware(d, buffer, start, count, texture, d.child, false),
    restored() {
      assert.deepEqual(Object.getOwnPropertyDescriptors(proto), before);
      assert.ok(!Object.hasOwn(batcher, 'commitMiddleware') && !timer && !listeners.size);
    },
  };
  change?.(w);
  vm.runInNewContext(code, {
    window, known, Int32Array, Float32Array, Uint8Array, Promise,
    document: {getElementById: () => target},
    setInterval: (cb) => { timer = cb; return 1; },
    clearInterval: () => { timer = null; },
  });
  w.tick();
  return w;
}

// Every outcome is logged, and anything but "active" leaves the engine alone.
for (const [state, options] of [
  ['off', {optimize: false}],
  ['unsupported', {code: source}],
  ['unsupported', {change: (w) => { w.cc.VERSION = '3.8.5'; }}],
  ['unsupported', {change: (w) => { w.Batcher.prototype.autoMergeBatches = () => {}; }}],
  ['mods', {change: (w) => { w.window.gpNext.mods.status = () => [{}]; }}],
]) {
  const w = world(options);
  assert.deepEqual(w.logs, [['host:log', 'render_optimization', state]]);
  if (state !== 'unsupported' || options.code) w.restored();
}

{
  const w = world();
  assert.equal(w.state(), 'active');
  // An unchanged material keeps its blend instance. A changed one does not.
  for (const [name, armature] of [['Pea0PRJ', 'pea0'], ['PeaFireYellowPRJ', 'YellowPeaPrj'],
    ['PeaFireBluePRJ', 'BluePeaPrj'], ['Body', 'BasicZombie']]) {
    const d = new w.Display(name, armature);
    d.customMaterial = d.customMaterial;
    assert.deepEqual([d.resets, d.getMaterialForBlend(2, 4) === d.child], [1, true], name);
    d.customMaterial.passes[0]._blocksInt[1][3] = 7;
    d.customMaterial = d.customMaterial;
    assert.equal(d.resets, 2, name);
  }
  // Only contiguous neighbours in the same state share a draw.
  const [a, b, c] = [new w.Display(), new w.Display(), new w.Display()];
  w.submit(a, 0); w.submit(b, 6); w.submit(c, 12);
  assert.deepEqual([w.batcher.submissions, w.batcher._middlewareIndexCount], [1, 18]);
  w.submit(a, 24);
  assert.equal(w.batcher.submissions, 2, 'a gap starts a new draw');
  for (const change of [
    (d) => { d.stencilStage = 2; },
    (d) => { d.child.passes[0]._shader = {}; },
    (d) => { d.child.passes[0].defines.USE_LOCAL = true; },
    (d) => { d.child.passes[0].blendState.targets[0].blendSrc = 1; },
    (d) => { d.child.passes[0]._descriptorSet.getTexture = () => 9; },
    ...[0, 1, 2, 3, 4, 5].map((i) => (d) => { d.child.passes[0]._blocksInt[i][0] = 1; }),
  ]) {
    const other = new w.Display();
    change(other);
    w.submit(a, 0);
    const count = w.batcher.submissions;
    w.submit(other, 6);
    assert.equal(w.batcher.submissions, count + 1, String(change));
  }
  w.fire('webglcontextlost');
  assert.deepEqual(w.logs.map((l) => l[2]), ['active', 'context-lost']);
  w.restored();
}

{
  // A wrapper that another script installs later is never removed.
  const w = world();
  const ours = w.proto.getMaterialForBlend;
  const theirs = function (...args) { return ours.apply(this, args); };
  w.proto.getMaterialForBlend = theirs;
  w.tick();
  assert.deepEqual([w.state(), w.proto.getMaterialForBlend], ['conflict', theirs]);
}

// The temporary pea atlas: allocated for dense mixed volleys only, texture
// coordinates put back after each draw, released with the scene.
{
  const made = [];
  const sampler = {info: {
    minFilter: 2, magFilter: 2, mipFilter: 0, addressU: 2, addressV: 2, addressW: 2,
  }};
  class Texture {
    isValid = true;
    isCompressed = true;
    setFilters() {}
    setMipFilter() {}
    setWrapMode() {}
    setAnisotropy() {}
    reset({width, height, format, mipmapLevel}) { this.gpu = {width, height, format, levelCount: mipmapLevel}; }
    getGFXTexture() { return this.gpu; }
    getGFXSampler() { return sampler; }
    getPixelFormat() { return 89; }
    uploadData(bytes) { this.bytes = bytes; made.push(this); }
    destroy() { this.isValid = false; }
  }
  const w = world({change: (x) => { x.cc.Texture2D = Texture; }});
  const pea = (plain) => {
    const d = plain ? new w.Display('Pea0PRJ', 'pea0') : new w.Display('PeaFireBluePRJ', 'BluePeaPrj');
    const size = plain ? 512 : 1024, sheet = new Texture(), vb = new Float32Array(36);
    sheet._uuid = (plain ? '74e13133-a9d5-410c-a555-3ddb8a88947c' : '963954f2-af66-4415-9d84-86b36b1ad090') + '@6c48a';
    sheet.reset({width: size, height: size, format: 89, mipmapLevel: 1});
    sheet.image = {data: new Uint8Array(size * size).fill(plain ? 1 : 2)};
    for (let i = 0; i < 4; i++) {
      vb[9 * i + 3] = plain ? (i % 2 ? 502 : 456) / 512 : 0.875;
      vb[9 * i + 4] = plain ? (i < 2 ? 362 : 320) / 512 : 0.5;
    }
    const mesh = {vData: vb, setDirty() {}};
    Object.assign(d, {_enableBatch: true, premultipliedAlpha: false});
    d._drawList.data[0].texture = sheet;
    d.renderData = {chunk: {vb, vertexOffset: 0}, vertexCount: 4, indexCount: 6, floatStride: 9};
    return {d, vb, sheet, start: vb.slice(),
      submit: () => w.batcher.commitMiddleware(d, mesh, 0, 6, sheet, d.child, true)};
  };
  const plain = pea(true), fire = pea(false);
  const volley = (n) => { for (let i = 0; i < n; i++) (i % 2 ? fire : plain).submit(); w.fire('draw'); };
  volley(63);
  assert.equal(made.length, 0);
  volley(64);
  assert.equal(made.length, 1);
  const [atlas] = made, at = 380 * 1024 + 388 * 4;
  assert.deepEqual([...atlas.bytes.subarray(at - 1, at + 225)], [2, ...Array(224).fill(1), 2]);
  plain.submit();
  assert.deepEqual([w.batcher._currTexture, plain.vb[3], plain.vb[4]], [atlas.gpu, 392 / 1024, 426 / 1024]);
  fire.d.child.passes[0]._blocksInt[0][0] = 9;
  fire.submit();
  assert.deepEqual([w.batcher._currTexture, w.batcher.couldMerge], [atlas.gpu, false], 'tints stay apart');
  w.fire('draw');
  assert.deepEqual(plain.vb, plain.start);
  fire.vb[3] = fire.vb[4] = 0.4;
  fire.submit();
  assert.equal(w.batcher._currTexture, fire.sheet.gpu, 'a fire pea over the copied area keeps its sheet');
  w.fire('scene');
  assert.equal(atlas.isValid, false);
}

console.log('performance_optimization.js checks passed');
