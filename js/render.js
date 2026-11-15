// Each screen registers a renderer; renderAll() redraws everything after state changes.
// Renderers for hidden screens return early.
const renderers = [];

export function onRender(renderer) {
  renderers.push(renderer);
}

export function renderAll() {
  renderers.forEach(renderer => renderer());
}
