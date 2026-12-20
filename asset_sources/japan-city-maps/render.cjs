const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { city } = require('./cities.cjs');

async function render(output, targets) {
  const maps = ['widehanga-day', 'widehanga-night', 'tokyo-day', 'tokyo-night'];
  if (!output || !targets.every((name) => maps.includes(name))) {
    throw new Error('Usage: node render.cjs OUTPUT_DIR [' + maps.join(' | ') + ']');
  }
  fs.mkdirSync(output, { recursive: true });
  for (const name of targets.length ? targets : maps) {
    const [region, time] = name.split('-');
    const tokyo = region === 'tokyo';
    const { svg, pins } = city(tokyo, time === 'night');
    if (/NaN|undefined|Infinity/.test(svg)) throw new Error('Invalid geometry for ' + name);
    const png = await sharp(Buffer.from(svg), { unlimited: true }).resize(1800, 1800).png().toBuffer();
    const dest = path.join(output, 'bg_' + region + '_map_tall_' + time);
    if (tokyo) fs.writeFileSync(dest + '.png', png);
    else
      await sharp(png)
        .webp({ quality: time === 'day' ? 89 : 95, effort: 6 })
        .toFile(dest + '.webp');
    console.log(name, pins);
  }
}

render(process.argv[2], process.argv.slice(3)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
