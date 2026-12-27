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
  const pending = new Map();
  const w = {
    known,
    advance(ms) {
      for (const [token, timer] of [...pending]) {
        if (timer.delay <= ms && pending.delete(token)) timer.cb();
      }
    },
    settle() { w.advance(2000); },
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
    setTimeout: (cb, delay) => { const token = {}; pending.set(token, {cb, delay}); return token; },
    clearTimeout: (cb) => pending.delete(cb),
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

// Emulate Cocos's deferred release queue. No original artwork is needed.
function imageWorld(change, options = {}) {
  return world({...options, change(w) {
    const assets = new Map(), deps = new Map(), releases = [];
    const device = w.cc.director.root.device = {
      gl: {isContextLost: () => false}, capabilities: {maxTextureSize: 4096},
      getFormatFeatures: () => 2,
    };
    const manager = {
      _dontDestroyAssets: [],
      tryRelease(image) {
        if (this.fail) throw Error('queue unavailable');
        releases.push(image);
      },
      _free(image) { if (!image.refCount) image.destroy(); },
      _freeAssets() { while (releases.length) this._free(releases.shift()); },
    };
    const dependUtil = {getDeps: (id) => deps.get(id) ?? []};
    class ImageAsset {
      decRef() { this.refCount--; manager.tryRelease(this); }
      addRef() { this.refCount++; }
      destroy() { this.data = null; assets.delete(this._uuid); }
    }
    class Texture2D {
      _assignImage() {}
      getPixelFormat() { return this.image.format; }
      getGFXTexture() { return this.gpu; }
    }
    const add = (id = '111aaa222', format = 89, size = 512) => {
      const dims = {width: size, height: size, format};
      const block = {89: 4, 93: 6, 96: 8}[format];
      const image = Object.assign(new ImageAsset(), dims, {
        _uuid: id, _native: '.astc', nativeUrl: 'assets/resources/native/' + id.slice(0, 2) + '/' + id + '.astc',
        loaded: true, isValid: true, refCount: 1, data: new Uint8Array(Math.ceil(size / block) ** 2 * 16),
      });
      const tex = Object.assign(new Texture2D(), dims, {
        _uuid: id + '@6c48a', image, _generatedMipmaps: [image], mipmaps: [image],
        gpu: {...dims, levelCount: 1, getTextureHandle: () => 42},
        loaded: true, isValid: true, refCount: 1, isCompressed: true,
      });
      deps.set(tex._uuid, [id]);
      assets.set(tex._uuid, tex);
      assets.set(id, image);
      return tex;
    };
    Object.assign(w.cc, {
      ImageAsset, Texture2D, isValid: (a) => !!a?.isValid, macro: {CLEANUP_IMAGE_CACHE: false},
      assetManager: {assets, dependUtil, _releaseManager: manager},
    });
    for (const p of [ImageAsset.prototype, Texture2D.prototype, dependUtil, manager])
      for (const name of Object.getOwnPropertyNames(p)) w.known.add(p[name]);
    Object.assign(w, {assets, deps, releases, manager, device, add, tex: add()});
    change?.(w);
  }});
}
{
  const w = imageWorld(v => {
    v.add('abc456abc', 93);
    v.add('987abc444', 96);
    v.peas = [v.add('74e13133-a9d5-410c-a555-3ddb8a88947c'),
      v.add('963954f2-af66-4415-9d84-86b36b1ad090', 89, 1024)];
  });
  assert.equal(w.releases.length, 0, 'no work during upload');
  w.advance(350);
  assert.equal(w.releases.length, 3);
  w.add('12abcd789');
  w.advance(2000);
  assert.equal(w.releases.length, 4, 'second pass picks up late assets only');
  assert.deepEqual(w.deps.get(w.tex._uuid), [], 'scene release must not decrement the image twice');
  assert.equal(w.tex.image.refCount, 0);
  assert.ok(w.tex.image.data, 'the native queue owns final disposal');
  w.tex.image.addRef(); // a second consumer arrives before cleanup
  w.manager._freeAssets();
  assert.ok(w.tex.image.data);
  assert.equal(w.assets.size, 9);
  for (const pea of w.peas) assert.ok(pea.image.data && pea.image.refCount === 1);
  const next = w.add('123aaa444');
  w.fire('scene'); w.settle();
  assert.deepEqual(w.releases, [next.image]);
  w.manager._freeAssets();
  assert.ok(!next.image.data && w.assets.has(next._uuid));
}
for (const change of [
  w => { w.tex.refCount = 0; }, w => { w.tex.image.refCount = 2; },
  w => { w.tex.loaded = false; }, w => { w.tex.isCompressed = false; },
  w => { w.tex.image.nativeUrl = 'mods/alternate.astc'; },
  w => { w.tex._generatedMipmaps = []; }, w => { w.tex.gpu.levelCount = 2; },
  w => { w.tex.gpu.getTextureHandle = () => 0; },
  w => { w.device.gl.isContextLost = () => true; }, w => { w.device.getFormatFeatures = () => 0; },
  w => { w.tex.image.data = new Uint8Array(2048); }, w => { w.tex.gpu.width--; },
  w => { w.tex.image.data = new Uint8Array(2097152); },
  w => { w.cc.macro.CLEANUP_IMAGE_CACHE = true; },
  w => { w.tex.image.decRef = () => assert.fail('foreign image method'); },
  w => { w.deps.get(w.tex._uuid).push('other'); }, w => { Object.freeze(w.deps.get(w.tex._uuid)); },
  w => { w.window.gpNext.mods.status = () => [{}]; },
  w => { w.window.gpNext.status = () => ({packs: [{meta: {}}], errors: []}); },
  w => { w.manager.fail = true; },
  w => { w.manager._free = () => assert.fail('foreign cleanup'); },
  w => { w.cc.ImageAsset.prototype.destroy = () => assert.fail('foreign destruction'); },
  w => { w.manager.tryRelease = () => assert.fail('foreign release'); },
  w => { w.manager._dontDestroyAssets.push(w.tex.image._uuid); },
]) {
  const w = imageWorld(change), refs = w.tex.image.refCount, deps = [...w.deps.get(w.tex._uuid)];
  w.settle();
  assert.deepEqual([w.releases.length, w.tex.image.refCount, w.deps.get(w.tex._uuid)], [0, refs, deps], String(change));
}
{
  const w = imageWorld();
  w.window.gpNext.mods.status = () => [{}];
  w.settle();
  assert.equal(w.releases.length, 0, 'recheck GP when the delayed job runs');
}
for (const event of ['webglcontextlost', 'pagehide']) {
  const w = imageWorld();
  w.fire(event); w.settle();
  assert.equal(w.releases.length, 0, 'a pending sweep must be cancelled');
}

// GP reports empty patches and edits on fresh installations too.
{
  const blank = {
    contentDigest: '6b4a732c1fb6f9a72454c36888622037f9e9964a67d44fcac7417083a966b9db',
    loaded: [], registered: [], errors: [], warnings: [],
  };
  for (const field of ['singleFile', 'editsPack']) {
    for (const [extra, expected] of [
      [{}, 1], [{contentDigest: 'other'}, 0], [{registered: ['Level:a']}, 0],
      [{loaded: ['a']}, 0], [{errors: ['a']}, 0], [{warnings: ['a']}, 0],
    ]) {
      const w = imageWorld(v => {
        v.window.gpNext.status = () => ({
          packs: [], errors: [], editsCount: 0,
          singleFile: blank, editsPack: blank, [field]: {...blank, ...extra},
        });
      });
      w.settle();
      assert.equal(w.releases.length, expected, field + JSON.stringify(extra));
    }
  }
}

// Only fixture signatures are substituted. Exercise the actual splash/menu
// transition, URL checks, metadata handoff and bounded warm-up queue.
const lines = [
  '0269ea2e-f905-401d-8361-8262f290bafb',
  '037943b0-db96-4e06-a8f9-378497015f66',
  '0a02fad7-4b96-4ce8-a15b-e52a2adae29f',
];
const bank = [...lines, ...Array(478).fill('fixture')];
const signature = [...bank.slice().sort().join(',')].reduce(
  (sum, ch) => Math.imul(sum ^ ch.charCodeAt(0), 16777619), 2166136261,
) >>> 0;
function speechWorld(change, optimize = true) {
  return world({optimize, code: simulated.replace('0xca177d7d', String(signature)), change(w) {
    const {cc, window} = w, assets = new Map(), calls = [], deps = bank.slice();
    let scene = 'splashScene';
    const start = () => { scene = 'mainScene'; w.tick(); };
    const original = (url, options, done) => calls.push({url, options, done});
    w.known.add(original);
    const handlers = {'.m4a': original};
    const read = (id, mode = 4, path = 'assets/resources/native/') => {
      const url = path + id.slice(0, 2) + '/' + id + '.m4a';
      handlers['.m4a'](url, {audioLoadMode: mode}, (error, data) => {
        assert.ifError(error);
        assets.set(id, {
          _uuid: id, isValid: true, _nativeAsset: data,
          get _player() { return this._nativeAsset.player; },
        });
      });
    };
    cc.director.getScene = () => ({name: scene});
    cc.Director.EVENT_BEFORE_UPDATE = 'update';
    cc.assetManager = {
      assets, downloader: {_downloaders: handlers},
      dependUtil: {getDeps: () => deps,
        getNativeDep: uuid => ({uuid, bundle: 'resources', ext: '.m4a', audioLoadMode: 4})},
    };
    class AudioClip {
      static AudioType = {WEB_AUDIO: 1};
      getDuration() {}
      destroy() {}
      set _nativeAsset(value) { this._player = value.player; }
    }
    class AudioSource { _syncPlayer() {} play() {} }
    class NPC { playSaySounds() { assert.fail('preloading must not play a line'); } }
    class NPC_Controller { Getflow() {} SetFlow() {} }
    Object.assign(cc, {AudioClip, AudioSource});
    for (const cls of [AudioClip, AudioSource, NPC, NPC_Controller]) {
      for (const name of Object.getOwnPropertyNames(cls.prototype)) w.known.add(cls.prototype[name]);
    }
    w.known.add(Object.getOwnPropertyDescriptor(AudioClip.prototype, '_nativeAsset').set);
    const language = {currentLanguage: 1}, actor = {NPC_Name: 'test'};
    const control = {npcs: [actor], CurrentFlowStep: 0, CurrentFlow: []};
    const modules = {
      'NPC.ts': {NPC}, 'NPC_Controller.ts': {NPC_Controller, npc_controller: control},
      'MultiLanguage.ts': {MultiLanguage: language},
    };
    const get = window.System.get;
    window.System.get = id => modules[id.split('/').pop()] ?? get(id);
    const marks = ['gp-next:local-sync:end', 'gp-next:candidate:end', 'gp-next:data-apply:end',
      'gp-next:save-backup:end', 'cocos-game-init-complete', 'first-scene-launched']
      .map(name => ({name, details: {required: false}}));
    window.__PVZGE_LITE_RUNTIME__ = {edition: 'lite'};
    window.__PVZGE_STARTUP_TIMELINE__ = {version: 1, marks};
    window.__TAURI_INTERNALS__ = {};
    window.AudioContext = class {};
    Object.assign(w, {marks, original, handlers, read, assets, deps, calls, start, language, actor, control});
    change?.(w);
  }});
}

for (const change of [
  w => { w.marks[3].details.required = true; },
  w => { w.marks.push({name: 'gp-next:js-import-startup:start'}); },
  w => { w.marks.pop(); },
  w => { w.cc.AudioSource.prototype._syncPlayer = () => {}; },
  w => { w.cc.AudioClip.prototype.destroy = () => {}; },
  w => { w.cc.assetManager.dependUtil.getNativeDep = () => ({uuid: 'changed'}); },
  w => { w.window.gpNext.mods.status = () => [{}]; },
  w => { w.deps[4] = 'replaced'; },
  w => { w.language.currentLanguage = 2; },
]) {
  const w = speechWorld(change);
  w.read(lines[0]);
  assert.equal(w.calls.length, 1, 'incompatible input keeps the native path: ' + change);
  w.start();
  assert.equal(w.handlers['.m4a'], w.original);
}
{
  const off = speechWorld(null, false);
  assert.equal(off.handlers['.m4a'], off.original);
  const w = speechWorld();
  w.read('00000000-0000-0000-0000-000000000000');
  w.read(lines[0], 2);
  w.read(lines[0], 4, 'mods/');
  assert.equal(w.calls.length, 3, 'unlisted clips, other modes and custom files load normally');
  const foreign = () => {};
  w.handlers['.m4a'] = foreign;
  w.start();
  assert.equal(w.handlers['.m4a'], foreign);
}

{
  const w = speechWorld();
  for (const id of lines) w.read(id);
  await Promise.resolve();
  w.start();
  for (const [i, id] of lines.entries()) w.actor['Special0' + (i + 1)] = [w.assets.get(id)];
  w.control.CurrentFlow = ['SAY', 'SPECIAL1', 'SPECIAL1', 'SPECIAL2', 'SPECIAL3']
    .map(Action => ({Action, Character: 'test'}));
  w.fire('update');
  for (const id of lines.slice(0, 2)) {
    const {url, done} = w.calls.shift();
    assert.ok(url.endsWith(id + '.m4a'));
    done(null, {url, type: 1, player: {}});
  }
  assert.equal(w.calls.length, 0, 'only the next two distinct cold groups are prefetched');
  w.control.CurrentFlowStep = 3;
  w.fire('update');
  assert.ok(w.calls[0].url.endsWith(lines[2] + '.m4a'));
}

for (const scenario of ['complete', 'timeout', 'failure', 'replaced', 'closed', 'mod']) {
  const w = speechWorld();
  for (const id of lines) w.read(id);
  await Promise.resolve();
  const clips = lines.map(id => w.assets.get(id));
  assert.deepEqual(clips.map(c => c._nativeAsset.duration), [0.552, 1.56, 1.56]);
  assert.ok(clips.every(c => c._player === null));
  w.start();
  assert.equal(w.handlers['.m4a'], w.original);
  assert.equal(w.calls.length, 0);
  w.actor.Tired_Short = clips;
  w.control.CurrentFlow = [{Action: 'NPC_ENTER'},
    {Action: 'TIRED', Lines: {zh: '你好'}, Character: 'test'}];
  w.fire('update');
  w.fire('update');
  assert.equal(w.calls.length, 2, 'cap concurrency and ignore unchanged dialogue');
  const finish = ({url, done}) => {
    const player = {destroyed: false, destroy() { this.destroyed = true; }};
    done(null, {type: 1, url, player});
    return player;
  };
  const first = w.calls.shift();
  if (scenario === 'failure') first.done(new Error('read failed'));
  if (scenario === 'timeout') w.advance(5000);
  if (scenario === 'replaced') w.assets.delete(lines[0]);
  if (scenario === 'closed') w.fire('pagehide');
  if (scenario === 'mod') w.fire('click', {target: {closest: selector => selector.includes('import:')}});
  const late = finish(first);
  assert.equal(late.destroyed, !['complete', 'mod'].includes(scenario), scenario);
  while (w.calls.length) finish(w.calls.shift());
  if (scenario === 'closed') {
    assert.ok(clips.every(c => !c._player));
    continue;
  }
  if (scenario === 'timeout' || scenario === 'failure') {
    assert.equal(clips[0]._player, null);
    w.fire('click', {target: {closest: () => true}});
    assert.ok(w.calls.length > 0, 'failed warm-ups can be retried at mod handoff');
    while (w.calls.length) finish(w.calls.shift());
  }
  assert.equal(clips.filter(c => c._player).length, scenario === 'replaced' ? 2 : 3);
  assert.equal(w.control.CurrentFlowStep, 0);
}

console.log('performance_optimization.js checks passed');
