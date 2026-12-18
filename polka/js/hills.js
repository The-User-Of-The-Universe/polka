// Draw a repeatable landscape locally, including the grain and tree silhouettes.
function paint(c, night) {
  const p = c.getContext("2d", { willReadFrequently: true });
  let seed = 175;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const colors = night
    ? ["#1b3541", "#63758d", "#435e78", "#2c5066", "#163c4b", "#0a2330"]
    : ["#edf3ed", "#e7dec9", "#b9cfc5", "#85ada1", "#497f76", "#225750"];
  c.width = 2400;
  c.height = 480;
  p.scale(2, 2);
  const sky = p.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, colors[0]);
  sky.addColorStop(1, night ? "#a9919d" : "#ffe7be");
  p.fillStyle = sky;
  p.fillRect(0, 0, 1200, 240);
  if (night) {
    const glow = p.createRadialGradient(895, 86, 28, 895, 86, 115);
    glow.addColorStop(0, "#fff8d744");
    glow.addColorStop(1, "#fff8d700");
    p.fillStyle = glow;
    p.fillRect(780, 0, 230, 210);
    for (let i = 0; i < 90; i++) {
      const x = 500 + random() * 700, y = 5 + random() * 130;
      p.fillStyle = i % 3 ? "#ecf7ff94" : "#fff8d7";
      p.beginPath();
      p.arc(x, y, i % 5 ? .65 : 1.2, 0, 7);
      p.fill();
    }
    seed = 175; // Keep the same mountain silhouettes in both themes.
  }
  p.fillStyle = night ? "#fff1cd" : "#ffb369";
  p.beginPath();
  p.arc(895, 86, night ? 33 : 45, 0, 7);
  p.fill();
  for (
    let [x, y, r] of night
      ? []
      : [[740, 60, 10], [767, 48, 7], [787, 67, 6], [1010, 39, 5]]
  ) {
    p.strokeStyle = night ? "#faf0ce" : "#46655e";
    p.lineWidth = 1.5;
    p.beginPath();
    p.moveTo(x - r, y - 3);
    p.quadraticCurveTo(x - 2, y - 2, x, y + 2);
    p.quadraticCurveTo(x + 1, y - 2, x + r, y - 5);
    p.stroke();
  }
  function ridge(i, points, trees) {
    p.fillStyle = colors[i];
    let j = 1, noise = 0;
    for (let x = 0; x < 1200; x++) {
      if (x > points[j][0]) j++;
      let [a, b] = points[j - 1], [d, e] = points[j];
      noise = noise * .93 + (random() - .5) * 2;
      let y = b + (e - b) * (x - a) / (d - a) + noise + 2 * Math.sin(x / 12);
      p.fillRect(x, y, 1, 260);
      if (trees && random() < .36) {
        let h = trees * (.14 + random() ** 3) * (.3 + Math.abs(x - 834) / 300);
        p.beginPath();
        p.moveTo(x, y - h);
        for (let s of [1, -1]) {
          for (let k = 1; k <= 9; k++) {
            let t = s === 1 ? k : 10 - k;
            let w = h * t * (.012 + .009 * random());
            p.lineTo(x + s * w, y - h + h * t / 9);
            p.lineTo(x + s * w * .51, y - h + h * (t + s * .14) / 9);
          }
          p.lineTo(x, y + 5 * (s === 1 ? 1 : -h / 5));
        }
        p.fill();
      }
    }
  }
  ridge(1, [
    [0, 220],
    [560, 145],
    [636, 103],
    [682, 121],
    [787, 83],
    [850, 123],
    [941, 105],
    [1070, 46],
    [1200, 108],
  ]);
  ridge(2, [
    [0, 200],
    [540, 118],
    [609, 89],
    [728, 149],
    [810, 115],
    [868, 147],
    [991, 90],
    [1020, 103],
    [1110, 63],
    [1200, 84],
  ]);
  ridge(3, [[0, 210], [490, 119], [669, 157], [809, 177], [953, 139], [
    1100,
    120,
  ], [1200, 82]], 6);
  ridge(4, [[0, 230], [475, 159], [599, 156], [758, 190], [857, 207], [
    1050,
    151,
  ], [1200, 121]], 17);
  ridge(5, [[0, 260], [470, 193], [620, 201], [775, 245], [946, 214], [
    1090,
    188,
  ], [1200, 153]], 48);
  const fade = p.createLinearGradient(320, 0, 810, 0);
  fade.addColorStop(0, colors[0]);
  fade.addColorStop(1, colors[0] + "00");
  p.fillStyle = fade;
  p.fillRect(0, 0, 1200, 240);
  let pixels = p.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    let v = (random() - .5) * 13;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += v;
  }
  p.putImageData(pixels, 0, 0);
}
