(function () {
  "use strict";
  // Cocos sizes the game canvas by window.devicePixelRatio, so scaling the
  // value it reads shrinks the WebGL back buffer and its GPU memory. Injected
  // after touch_input_adapter.js, which keeps measuring the real ratio.
  const host = window.__gardendlessHost;
  const scale = host ? host.config.renderScale : null;
  if (typeof scale !== "number" || !(scale > 0 && scale < 1)) return;
  const real = Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
  if (!real || !real.configurable || typeof real.get !== "function") return;
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    enumerable: real.enumerable,
    get: function () {
      // Cocos caps the ratio at 2. Scaling a higher one would leave the lower
      // presets at or near full size on a 3x screen.
      return Math.min(real.get.call(window), 2) * scale;
    }
  });
})();
