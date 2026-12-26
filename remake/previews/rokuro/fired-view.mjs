// Blender で撮った一周分の焼き上がり見本。上3段が藍、下3段が朱。
const VIEWS = 12;
const COLUMNS = 4;

export function paintFiredView(ctx, atlas, view, heat, x, y, size) {
  const tile = atlas.naturalWidth / COLUMNS;
  const frame = number => ctx.drawImage(atlas, (number % COLUMNS) * tile,
    Math.floor(number / COLUMNS) * tile, tile, tile, x, y, size, size);
  ctx.save();
  if (heat < 1) {
    frame(view);
  }
  if (heat > 0) {
    ctx.globalAlpha = heat;
    frame(view + VIEWS);
  }
  ctx.restore();
}

export function createFiredViewer(canvas, controls, art) {
  const ctx = canvas.getContext('2d');
  let atlas = null, request = 0, view = 0, heat = 0, drag = null;

  function draw() {
    if (!atlas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paintFiredView(ctx, atlas, view, heat, 0, 0, canvas.width);
    canvas.dataset.angle = String(view * 360 / VIEWS);
  }

  const orientation = controls.querySelector('output');
  let turned = false;
  function rotateTo(next, announce = false) {
    turned = true;
    orientation.setAttribute('aria-live', announce ? 'polite' : 'off');
    view = next;
    draw();
    orientation.textContent = `${canvas.dataset.angle}°`;
  }

  function turn(direction) {
    rotateTo((view + direction + VIEWS) % VIEWS, true);
  }

  controls.addEventListener('click', event => {
    const target = event.target.closest('button[data-turn]');
    if (target) turn(Number(target.dataset.turn));
  });
  canvas.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, view };
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const step = Math.max(12, canvas.getBoundingClientRect().width / 8);
    const change = Math.round((event.clientX - drag.x) / step);
    const next = ((drag.view + change) % VIEWS + VIEWS) % VIEWS;
    if (next !== view) rotateTo(next);
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });

  return {
    get atlas() { return atlas; },
    async show(shape) {
      const pending = ++request;
      atlas = drag = null;
      view = heat = 0;
      orientation.textContent = turned ? '0°' : '左右にスワイプ';
      art.removeAttribute('data-blender');
      canvas.hidden = controls.hidden = true;
      if (!ctx) return;
      const image = new Image();
      image.src = new URL(`../../img/ui/rokuro/blender-hagal-${shape}.webp`, import.meta.url).href;
      try { await image.decode(); } catch { return; }
      if (pending !== request || image.naturalHeight * COLUMNS ** 2 !== image.naturalWidth * VIEWS * 2) return;
      atlas = image;
      draw();
      art.setAttribute('data-blender', '');
      canvas.hidden = controls.hidden = false;
    },
    setHeat(value) {
      heat = value;
      draw();
    },
  };
}
