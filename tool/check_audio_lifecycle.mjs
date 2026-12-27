import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(
  new URL('../assets/game_bridge/audio_lifecycle.js', import.meta.url),
  'utf8',
);

function run(navigator = {audioSession: {type: 'auto'}}) {
  const calls = [];
  class AudioContext {
    constructor(options) {
      this.options = options;
      this.state = 'running';
      this.listeners = [];
    }
    addEventListener(type, listener) { this.listeners.push(listener); }
    resume() { calls.push('resume'); this.state = 'running'; return Promise.resolve(); }
    suspend() { calls.push('suspend'); this.state = 'suspended'; return Promise.resolve(); }
  }
  class HTMLMediaElement {
    constructor() { this.paused = true; }
    addEventListener() {}
    play() { calls.push('play'); this.paused = false; return Promise.resolve(); }
    pause() { calls.push('pause'); this.paused = true; }
  }
  const window = {AudioContext, webkitAudioContext: AudioContext, HTMLMediaElement, navigator};
  vm.runInNewContext(source, {window, Promise, DOMException});
  return {window, calls, Base: AudioContext, Media: HTMLMediaElement};
}

const tick = () => new Promise(resolve => setImmediate(resolve));

{
  const {window, calls, Base, Media} = run();
  assert.equal(window.navigator.audioSession.type, 'playback', 'the page asks for a playback session');
  const context = new window.AudioContext({sampleRate: 32000});
  assert.ok(context instanceof Base, 'tracked contexts stay AudioContexts');
  assert.deepEqual(context.options, {sampleRate: 32000});
  assert.equal(window.webkitAudioContext, window.AudioContext);
  const element = new Media();
  await element.play();
  calls.length = 0;

  window.__gardendlessSetSceneActive(false);
  assert.deepEqual(calls, ['suspend', 'pause'], 'inactive suspends running audio');

  let resumed = false;
  context.resume().then(() => { resumed = true; });
  let played = false;
  element.play().then(() => { played = true; });
  await tick();
  assert.equal(resumed, false, 'resume waits while the scene is inactive');
  assert.equal(played, false, 'play waits while the scene is inactive');
  assert.deepEqual(calls, ['suspend', 'pause']);

  window.__gardendlessSetSceneActive(true);
  await tick();
  assert.equal(resumed, true);
  assert.equal(played, true);
  assert.equal(context.state, 'running');
  assert.equal(element.paused, false);
}

{
  // WebKit before the Audio Session API has no navigator.audioSession.
  const {window, calls} = run({});
  const context = new window.AudioContext();
  context.state = 'suspended';
  window.__gardendlessSetSceneActive(false);
  window.__gardendlessSetSceneActive(true);
  await tick();
  assert.deepEqual(calls, [], 'audio the page left suspended stays suspended');
  await context.resume();
  assert.deepEqual(calls, ['resume'], 'resume runs at once while active');
}

{
  const {window, calls, Media} = run();
  const context = new window.AudioContext();
  const element = new Media();
  await element.play();
  window.__gardendlessSetSceneActive(false);
  await context.suspend();
  element.pause();
  calls.length = 0;

  window.__gardendlessSetSceneActive(true);
  await tick();
  assert.deepEqual(calls, [], 'a game stop during inactivity cancels host restoration');
  assert.equal(context.state, 'suspended');
  assert.equal(element.paused, true);
}

{
  const {window, calls, Media} = run();
  const context = new window.AudioContext();
  const element = new Media();
  window.__gardendlessSetSceneActive(false);
  const resumed = context.resume();
  const played = assert.rejects(element.play(), {name: 'AbortError'});
  await context.suspend();
  element.pause();
  calls.length = 0;

  window.__gardendlessSetSceneActive(true);
  await Promise.all([resumed, played]);
  assert.deepEqual(calls, [], 'a later stop also cancels deferred starts');
  assert.equal(context.state, 'suspended');
  assert.equal(element.paused, true);
}

{
  const {window, calls, Media} = run();
  const context = new window.AudioContext();
  const element = new Media();
  window.__gardendlessSetSceneActive(false);
  await context.suspend();
  element.pause();
  const resumed = context.resume();
  const played = element.play();
  calls.length = 0;

  window.__gardendlessSetSceneActive(true);
  await Promise.all([resumed, played]);
  assert.deepEqual(calls, ['resume', 'play'], 'a new start after stopping still runs on activation');
  assert.equal(context.state, 'running');
  assert.equal(element.paused, false);
}

// Synthetic DOM and timing checks. No WebView, audio device or recordings.
function fixture() {
  const tracked = [];
  class TrackingSet extends Set {
    constructor() { super(); tracked.push(this); }
  }
  class Audio extends EventTarget {
    constructor() {
      super();
      this.paused = true;
      this.ended = false;
      this.error = null;
      this.readyState = 4;
      this.networkState = 1;
      this.listenCount = new Map();
      this.starts = this.stops = 0;
    }
    addEventListener(key, cb) {
      this.listenCount.set(key, 1 + (this.listenCount.get(key) ?? 0));
      super.addEventListener(key, cb);
    }
    signal(key) { this.dispatchEvent(new Event(key)); }
    play() {
      this.starts++;
      if (this.throws) throw this.throws;
      if (this.reject) return this.result = Promise.reject(this.reject);
      this.ended = false;
      this.error = null;
      this.paused = false;
      return this.result = this.next || Promise.resolve();
    }
    pause() { this.stops++; this.paused = true; }
  }
  class Context extends EventTarget {
    constructor() { super(); this.state = 'running'; this.starts = this.stops = 0; }
    suspend() { this.stops++; this.state = 'suspended'; return Promise.resolve(); }
    resume() { this.starts++; this.state = 'running'; return Promise.resolve(); }
    close() { this.state = 'closed'; this.dispatchEvent(new Event('statechange')); }
  }
  const window = {AudioContext: Context, HTMLMediaElement: Audio, navigator: {}};
  vm.runInNewContext(source, {window, Promise, DOMException, Set: TrackingSet});
  return {
    Audio, Context: window.AudioContext, active: window.__gardendlessSetSceneActive,
    retained: () => tracked.reduce((n, s) => n + s.size, 0),
  };
}

async function auditRetention(each) {
  const results = {};
  for (const kind of ['ended', 'pause', 'error', 'emptied', 'reject', 'throw']) {
    const {Audio, retained} = fixture();
    for (let i = 0; i < each; i++) {
      const a = new Audio();
      if (kind === 'reject') {
        a.reject = new DOMException('denied', 'NotAllowedError');
        const played = a.play();
        assert.equal(played, a.result, 'the page receives the original play promise');
        await assert.rejects(played, {name: 'NotAllowedError'});
      } else if (kind === 'throw') {
        a.throws = new TypeError('discarded');
        assert.throws(() => a.play(), err => err === a.throws);
      } else {
        const played = a.play();
        assert.equal(played, a.result);
        await played;
        if (kind === 'ended') { a.paused = true; a.ended = true; a.signal('ended'); }
        if (kind === 'pause') a.pause();
        if (kind === 'error') { a.error = {code: 3}; a.signal('error'); }
        if (kind === 'emptied') {
          a.paused = true; a.networkState = a.readyState = 0; a.signal('emptied');
        }
      }
    }
    await tick();
    results[kind] = retained();
  }
  return results;
}

{
  const {Audio, Context, active, retained} = fixture();
  const a = new Audio(), c = new Context();
  await a.play();
  active(false);
  a.signal('pause');
  assert.equal(retained(), 3);  // one context, one suspended context, one paused element
  const requested = a.play();
  const resume = c.resume();
  active(true);
  active(false); // a second interruption before the callbacks have run
  await tick();
  assert.equal(a.starts, 1);
  assert.equal(c.starts, 0);
  active(true);
  await Promise.all([requested, resume]);
  assert.equal(a.starts, 2, 'manual request replaces automatic media restoration');
  assert.equal(c.starts, 1, 'manual request replaces automatic context restoration');
  active(false); a.pause(); c.close();
  active(true); await tick();
  assert.equal(retained(), 0);
  assert.equal(a.starts, 2);
  assert.equal(c.starts, 1);
}

{
  const {Audio, active, retained} = fixture();
  const a = new Audio();
  for (let i = 0; i < 12; i++) {
    await a.play();
    a.paused = true; a.readyState = a.networkState = 0;
    a.signal('emptied');
  }
  assert.equal(retained(), 0);
  for (const n of a.listenCount.values()) assert.equal(n, 1);
  let reject;
  a.next = new Promise((_, r) => { reject = r; });
  const stale = assert.rejects(a.play(), {name: 'AbortError'});
  a.next = null;
  await a.play();
  reject(new DOMException('old request', 'AbortError'));
  await stale;
  for (const key of ['emptied', 'ended', 'error', 'pause']) a.signal(key);
  active(false);
  assert.equal(a.stops, 1, 'late events did not detach an active replay');
  a.signal('pause');
  active(true);
  await tick();
  assert.equal(a.paused, false);
  active(false); a.error = {code: 3}; a.signal('error');
  active(true); await tick();
  assert.equal(a.paused, true);
  assert.equal(retained(), 0);
}

{
  const {Audio, active, retained} = fixture();
  const a = new Audio(), b = new Audio(), c = new Audio();
  await Promise.all([a.play(), b.play(), c.play()]);
  active(false);
  a.throws = new TypeError('discarded during background');
  b.reject = new DOMException('denied', 'NotAllowedError');
  active(true); await tick();
  assert.equal(retained(), 1);
  assert.equal(c.paused, false);
  active(false);
  c.signal('pause');
  c.paused = true; c.readyState = 0; c.networkState = 0;
  c.signal('emptied');
  active(true); await tick();
  assert.equal(c.starts, 2);
  assert.equal(retained(), 0);
}

const counts = await auditRetention(1000);
assert.deepEqual(counts, {ended: 0, pause: 0, error: 0, emptied: 0, reject: 0, throw: 0});
console.log('audio_lifecycle.js checks passed');
