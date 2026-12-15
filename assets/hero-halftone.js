(() => {
  const canvas = document.querySelector('.hero-halftone');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const frameInterval = 1000 / 24;
  const palette = [
    [59, 38, 91], [121, 65, 188], [225, 80, 174],
    [245, 128, 132], [83, 106, 248], [55, 210, 232]
  ];
  const lightLevels = [.34, .52, .71, .9, 1.08];
  const inks = palette.flatMap(color => lightLevels.map(light =>
    `rgb(${color.map(channel => Math.min(255, Math.round(channel * light))).join(', ')})`
  ));
  const points = [];
  for (let row = 0; row < 48; row++) {
    const latitude = Math.PI * (row + .5) / 48;
    const radius = Math.sin(latitude);
    const count = Math.max(1, Math.round(96 * radius));
    for (let column = 0; column < count; column++) {
      const longitude = 2 * Math.PI * (column + (row % 2) * .5) / count;
      points.push({
        x: radius * Math.cos(longitude),
        y: -Math.cos(latitude),
        z: radius * Math.sin(longitude),
        longitude,
        v: latitude / Math.PI
      });
    }
  }
  let width = 0;
  let height = 0;
  let phase = 0;
  let frame = 0;
  let lastDraw = 0;
  let visible = false;

  function draw() {
    if (!width || !height) return;

    context.clearRect(0, 0, width, height);
    const size = Math.min(width, height) * .41;
    const turn = phase * .10 + .55;
    const cosTurn = Math.cos(turn);
    const sinTurn = Math.sin(turn);
    const cosTilt = Math.cos(.25);
    const sinTilt = Math.sin(.25);
    const paths = inks.map(() => new Path2D());
    for (const point of points) {
      const x = point.x * cosTurn + point.z * sinTurn;
      const rotatedZ = point.z * cosTurn - point.x * sinTurn;
      const z = point.y * sinTilt + rotatedZ * cosTilt;
      if (z <= 0) continue; // Hide the back of the sphere.

      const y = point.y * cosTilt - rotatedZ * sinTilt;
      // Carry the waves through the surface and its silhouette.
      const fold = Math.sin(point.longitude * 3 - phase);
      const ridge = Math.sin(point.longitude * 7 + point.v * 12 - phase * .65);
      const edge = .57 + .16 * fold
        + .08 * Math.sin(point.longitude * 5 + phase * .85)
        + .035 * Math.sin(point.longitude * 9 - phase * 1.25);
      const distance = point.v - edge;
      const density = Math.max(.24, Math.min(1, (.24 - distance) / .39));
      const surface = 1 + .14 * fold * Math.sin(point.v * Math.PI) + .065 * ridge;
      const perspective = 1 / (1 - z * surface * .19);
      const radius = Math.min(size * .032, 4.5) * density ** 1.15
        * Math.sqrt(z) * perspective * (.85 + .15 * ridge);
      if (radius < .35) continue;

      const band = Math.max(0, Math.min(palette.length - 1, Math.floor((distance + .45) * 9)));
      // An upper-left key light, darker folds and a narrow rim define the depth.
      const key = Math.max(0, -.48 * x - .56 * y + .67 * z);
      const rim = (1 - z) ** 4 * Math.max(0, .4 + .6 * x);
      const light = Math.max(0, Math.min(lightLevels.length - 1,
        Math.floor((key * .74 + rim * .5 + ridge * .12) * lightLevels.length)));
      const path = paths[band * lightLevels.length + light];
      const px = width / 2 + x * size * surface * perspective;
      const py = height / 2 + y * size * surface * perspective;
      const angle = Math.atan2(y, x) + Math.PI / 2;
      path.moveTo(px + Math.cos(angle) * radius, py + Math.sin(angle) * radius);
      path.ellipse(px, py, radius, radius * (.53 + .47 * z), angle, 0, 2 * Math.PI);
    }
    paths.forEach((path, index) => {
      context.fillStyle = inks[index];
      context.fill(path);
    });
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    draw();
  }

  function animate(time) {
    if (!lastDraw) lastDraw = time;
    const elapsed = time - lastDraw;
    if (elapsed >= frameInterval) {
      const step = elapsed - elapsed % frameInterval;
      phase += Math.min(step, 100) * .0011;
      lastDraw += step;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    if (!visible || document.hidden || reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastDraw = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
  }

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(canvas);
  document.addEventListener('visibilitychange', syncMotion);
  reducedMotion.addEventListener('change', syncMotion);
  resize();
})();
