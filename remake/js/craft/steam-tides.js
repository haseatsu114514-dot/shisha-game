// 波の両岸が立ち上がり、山が外へ走ってほどける。短冊は描画・接触・斬撃で共用する。
const PROFILES = {
  tide:        { rise: 32, shoulder: .44, lip: .23 },
  ripplePair:  { rise: 27, shoulder: .34, lip: .23, echo: .50 },
  springTide:  { rise: 40, shoulder: .32, lip: .19 },
  terraceTide: { rise: 34, shoulder: .45, lip: .14, shelf: true },
  breakers:    { rise: 49, shoulder: .34, lip: .14 },
  sawTide:     { rise: 42, shoulder: .29, lip: .13, pointed: true, echo: .68 },
  undertow:    { rise: 45, shoulder: .52, lip: .20, returning: true },
  braidTide:   { rise: 41, shoulder: .34, lip: .20, echo: .72, returning: true },
  stormTide:   { rise: 53, shoulder: .39, lip: .15, split: true },
  echoTide:    { rise: 46, shoulder: .35, lip: .16, echo: .68 },
};
const ease = t => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const crest = (u, peak, shoulder, lip, pointed) => {
  const d = Math.min(1, Math.abs(u - peak) / (u < peak ? shoulder : lip));
  return pointed ? 1 - d : 1 - d * d * (3 - 2 * d);
};

export function buildTideWing(plan, width, height, fromTop, left, row, speed) {
  const profile = PROFILES[plan.kind];
  const rise = Math.min(profile.rise * (plan.alternate ? .85 : 1), width * .28);
  const h = Math.ceil(rise * 1.65 + 22);
  const count = Math.ceil(width / 5);
  const wing = { profile, width, rise, h, left, fromTop, row, alternate: plan.alternate, breaks: plan.chapter >= 3 ? 2 : 1,
    travelTime: (height + h) / speed, frame: -1,
    cells: Array.from({ length: count }, () => ({ x: 0, y: 0, w: 0, h: 0 })) };
  updateTideWing(wing, 0);
  return wing;
}

// 波に周期的な上下動を重ねず、一回の通過を「寄せる・砕ける・引く」の三段で描く。
export function updateTideWing(wing, age) {
  const frame = Math.floor(age * 30);
  if (frame === wing.frame) return false;
  wing.frame = frame;
  const { profile, rise, width, h, cells, row } = wing;
  const t = frame / (30 * wing.travelTime);
  const opening = ease((t + .03) / .40);
  const breaking = ease((t - .18 + .035 * row) / .57);
  const ebb = ease((t - .62) / .40);
  const release = ease((t - .49) / .32);
  const near = .26 * ebb, far = .38 + .62 * opening;
  let peak = .14 + .65 * breaking;
  if (profile.returning && row % 2) peak = .89 - .68 * breaking;
  const height = rise * (.68 + .32 * opening) * (1 - .62 * ebb);
  const shoulder = profile.shoulder * (wing.alternate ? 1.16 : 1);
  const spread = profile.split ? .40 * breaking : profile.echo ? .29 : 0;
  // 山とその引き波だけを描く。波の届いていない水面は空け、先が細くほどける。
  const start = Math.max(0, peak - shoulder - spread - .05), end = Math.min(1, peak + profile.lip + .13);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], t0 = i / cells.length, t1 = (i + 1) / cells.length;
    const along = (t0 + t1) / 2;
    const u = start + (end - start) * along;
    const main = crest(u, peak, shoulder, profile.lip, profile.pointed);
    let fold = main;
    if (profile.shelf) fold = Math.min(1, main * 1.65);
    if (profile.echo || profile.split) {
      const second = crest(u, peak - spread, shoulder * .58, profile.lip, profile.pointed);
      fold = Math.max(fold, second * (profile.split ? .82 * breaking : profile.echo));
    }
    const trough = crest(u, peak + profile.lip + .06, .12, .18, false);
    const join = wing.breaks === 1 ? Math.abs(along - .52) : Math.min(Math.abs(along - .34), Math.abs(along - .70));
    const foam = ease((join - release * .065) / .07);
    const peel = wing.breaks === 1 ? ease((along - .43) / .18) : ease((along - .26) / .16) + ease((along - .62) / .16);
    const forward = 9 + height * (.21 + fold - .23 * trough - .12 * along) + rise * .13 * release * peel;
    const taper = ease(along / .21) * ease((1 - along) / .24);
    const thickness = (.7 + taper * (2.4 + 12 * fold + 2.5 * (1 - along))) * (1 - release * (1 - foam));
    const a = width * (near + (far - near) * (start + (end - start) * t0));
    const b = width * (near + (far - near) * (start + (end - start) * t1));
    c.x = wing.left ? width - b : a; c.w = b - a;
    c.y = wing.fromTop ? forward : h - forward - thickness;
    c.h = thickness < .55 ? 0 : thickness;
  }
  return true;
}
