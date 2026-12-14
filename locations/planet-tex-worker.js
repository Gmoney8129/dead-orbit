// Background worker for the Locations planet view: makes the sharp planet surface
// (planet-tex.js) without stalling the page. The phone/web app loads it as a file.
importScripts('planet-tex.js');
self.onmessage = (e) => {
  const { b, W, H } = e.data;
  const px = self.PlanetTex.build(b, W, H);
  self.postMessage({ n: b.n, W, H, buf: px.buffer }, [px.buffer]);
};
