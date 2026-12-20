// 店ごとに木部・張り地・金物を替える。寸法はメートル。
export function furniture(scene, shop) {
  const { box, rounded, cylinder, torus, quad, shadow, lights } = scene;
  const mint = shop === 'peppermint', kilim = shop === 'kemuriya';
  const wood = mint ? '#829d8d' : '#68381f', brass = mint ? '#c89963' : '#a57546';
  const fabric = mint ? '#aec7b8' : kilim ? '#aa432d' : '#64603a';
  const seam = mint ? '#e5dfc5' : kilim ? '#dca464' : '#928359';
  const top = mint ? '#f7e6d4' : kilim ? '#b57440' : '#9e572d';
  const trim = mint ? '#c59968' : kilim ? '#44322b' : wood;
  const finish = mint || kilim ? 'metal' : 'wood';
  const signs = [-1, 1];

  // ぺぱーみんとのハートは、中央からふくらむ表裏と外周のパイピングを一緒に作る。
  function heart(point) {
    const edge = (i, radius, depth) => {
      const t = i * Math.PI / 16;
      const u = .218 * radius * Math.sin(t) ** 3;
      const y = .013 * radius * (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t) + 2);
      return point(u, .649 + y, .014 - y * .33 + depth);
    };
    const layers = [[.047,-.084], [.79,-.059], [1,-.009], [1,.009], [.84,.048], [.57,.083], [.047,.095]];
    for (let i = 0; i < 32; i++) {
      for (let j = 1; j < layers.length; j++) {
        const a = layers[j - 1], b = layers[j];
        quad(edge(i, ...a), edge(i, ...b), edge(i + 1, ...b), edge(i + 1, ...a),
          j === 3 ? '#ffddbd' : '#e58981', 'cloth');
      }
    }
    for (const offset of [-.069,.108]) {
      quad(point(-.013,.636,offset),point(.013,.636,offset),
        point(.013,.662,offset),point(-.013,.662,offset),'#fcba9b','cloth');
    }
  }

  function sofa(x, z, width, wall) {
    // u は壁に平行、v は通路側が正。背もたれの傾斜に織柄も合わせる。
    const side = wall === 'left' ? 1 : wall === 'right' ? -1 : 0;
    const yaw = -side * Math.PI / 2;
    const point = (u,y,v) => side ? [x + v * side, y, z + u * side] : [x + u, y, z - v];
    const pad = (u,y,v,w,h,d,r,c,m,tilt=0) => rounded(...point(u,y,v), w,h,d,r,c,m,tilt,yaw);
    shadow(x, z, side ? 1.37 : width + .6, side ? width + .6 : 1.37);
    pad(0,.225,0,width-.03,.18,.8,.018,wood,mint?'cloth':'wood');
    pad(0,.48,-.361,width-.04,.49,.105,.028,wood,mint?'cloth':'wood');
    for (const sign of signs) {
      const end = sign * (width / 2 - .069);
      for (const v of [-.335, .335]) {
        cylinder(...point(end,.074,v), .031,.047,.148,trim,8,finish);
        cylinder(...point(end,.017,v), .033,.035,.034,brass,8,'metal');
      }
      pad(end,.424,0,.138,.408,.84,mint ? .054 : .016,mint?fabric:wood,mint?'cloth':'wood');
      if (!mint) pad(end,.631,0,.138,.039,.84,.014,top,'wood');
    }
    const count = Math.max(1, Math.round(width / .78)), w = (width - .268) / count;
    for (let i = 0; i < count; ++i) {
      const u = (i - (count - 1) / 2) * w;
      pad(u,.39,.056,w-.004,.171,.722,.049,fabric,'cloth');
      pad(u,.685,-.27,w-.003,.482,.229,.078,fabric,'cloth',.137);
      // たるみを持たせた座面の縁と、背もたれの鋲・キリムの柄。
      const p = (dx, dy, lift) => point(u + dx,.685 + dy,-.153 - dy * .138 + lift);
      const seamAt = (s,dy) => point(u + s*(w-.098), .425 + .029*s*s + dy, .418);
      for (let s = -.5; s < .5; s += .25)
        quad(seamAt(s,0),seamAt(s+.25,0),seamAt(s+.25,.006),seamAt(s,.006),seam,'cloth');
      if (kilim) {
        for (const [r, lift, color] of [[.164,0,seam],[.14,.002,'#703025'],[.095,.004,'#be643b'],[.054,.006,seam]]) {
          quad(p(-r,0,lift),p(0,r,lift),p(r,0,lift),p(0,-r,lift),color,'cloth');
        }
        for (const sign of signs) {
          const dx = sign * (w/2 - .106);
          quad(p(dx,-.158,0),p(dx,.158,0),p(dx+.016,.158,0),p(dx+.016,-.158,0),seam,'cloth');
        }
      } else {
        for (const sign of signs) {
          const dx = sign * w * .24;
          quad(p(dx-.017,0,0),p(dx,.024,0),p(dx+.017,0,0),p(dx,-.024,0),mint?'#859f91':'#413d24','cloth');
          quad(p(dx-.008,0,.002),p(dx,.009,.002),p(dx+.008,0,.002),p(dx,-.009,.002),seam,'cloth');
        }
      }
    }
    for (const sign of kilim ? [1] : signs) {
      const u = sign * (width / 2 - .378);
      const color = mint ? '#eda499' : kilim ? '#d08146' : sign < 0 ? '#b76849' : '#deae82';
      rounded(...point(u,.637,-.006), .376,.365,.17,.078,color,'cloth',.37,yaw - sign*.17,side?0:sign*.14);
    }
    if (mint) heart(point);
  }

  function stool(x,z) {
    shadow(x,z,.72,.72);
    const disk = (y,r1,r2,h,c,m) => cylinder(x,y,z,r1,r2,h,c,18,m);
    if (mint) {
      disk(.016,.188,.183,.032,brass,'metal');
      disk(.054,.173,.044,.048,brass,'metal');
      disk(.337,.038,.028,.54,brass,'metal');
      box(x,.237,z,.32,.014,.014,brass,'metal');
      box(x,.237,z,.014,.014,.32,brass,'metal');
    } else {
      for (const dx of signs) for (const dz of signs) {
        const leg = (y,r1,r2,h,c,m) => cylinder(x+dx*.122,y,z+dz*.122,r1,r2,h,c,8,m);
        leg(.312,.016,.023,.59,trim,finish);
        leg(.021,.019,.019,.042,brass,'metal');
      }
    }
    if (kilim) {
      rounded(x,.61,z,.39,.04,.39,.014,trim,'metal');
      rounded(x,.67,z,.374,.104,.375,.035,'#9f532c','leather');
      rounded(x+.163,.894,z,.031,.372,.387,.014,brass,'metal',0,0,-.113);
      rounded(x+.14,.918,z,.048,.293,.343,.022,'#954f2a','leather',0,0,-.113);
      for (const sign of signs) box(x+sign*.122,.24,z,.021,.023,.25,trim,'metal');
      return;
    }
    torus(x,.236,z,.164,.0115,brass,'metal');
    const seat = mint ? '#eb9f90' : fabric;
    disk(.605,.174,.198,.052,mint?brass:wood,finish);
    disk(.648,.198,.203,.04,seat,'leather');
    disk(.68,.203,.194,.032,seat,'leather');
    disk(.706,.194,.154,.022,seat,'leather');
    disk(.718,.154,.078,.009,seat,'leather');
    torus(x,.691,z,.197,.004,mint?'#ffe0c1':seam,'leather');
  }

  function plant(x,z,height,y=0) {
    const large = height > .6, succulent = height < .3;
    const r = height * (large ? .11 : .215), pot = height * (large ? .23 : .446);
    const band = (t,a,b,h,c,m) => cylinder(x,y+t*pot,z,r*a,r*b,pot*h,c,12,m);
    shadow(x,z,4*r,4*r,y + (y ? .002 : .008));
    band(.047,.67,.7,.094,trim,finish);
    band(.48,.7,1,.8,mint?'#ebd6bc':'#a5613a',mint?'marble':'metal');
    band(.918,1.045,1.045,.132,brass,'metal');
    band(.98,.94,.94,.029,'#36241b');
    const stem = (height-pot)*.724;
    if (!succulent) cylinder(x,y+pot+stem/2,z,.013*height,.006*height,stem,'#5d512f',7,'wood');
    // 葉を少しずつ回し、主脈に沿って曲げる。卓上は背の低い多肉植物。
    const count = large ? 33 : succulent ? 17 : 20;
    for (let i = 0; i < count; i++) {
      const t = i / (count-1), a = i*2.4 + x + z;
      const length = (succulent ? .371 : .246) * (1 - t*.56) * (1 + .1*Math.sin(a*5));
      const root = y + pot + (succulent ? 0 : (.17 + t * .55)*(height-pot));
      const lift = y + height - root;
      const leaf = (s,edge) => {
        const arch = Math.sin(s*Math.PI);
        const w = edge * (.002 + arch * (large ? .058 : .083));
        const h = Math.min(y+height, root + lift*s*(.06 + t*.94) + height*(arch*.079 - Math.abs(w)*.43));
        return [x + (s*length*Math.cos(a)-w*Math.sin(a))*height, h,
          z + (s*length*Math.sin(a)+w*Math.cos(a))*height];
      };
      for (let k = 0; k < 3; k++) for (const e of signs) {
        const l = k/3, b = (k+1)/3;
        const color = e < 0 ? (i%2?'#37542d':'#516b36') : (i%2?'#728649':'#809846');
        quad(leaf(l,0),leaf(l,e),leaf(b,e),leaf(b,0),color,'leaf');
      }
    }
  }

  function candle(x,z) {
    shadow(x,z,.224,.224,.482,.49);
    const wax = (y,r1,r2,h,c,m) => cylinder(x,y,z,r1,r2,h,c,12,m);
    wax(.486,.05,.049,.012,brass,'metal');
    wax(.526,.046,.048,.07,'#ffbb5b','light');
    wax(.561,.045,.045,.006,'#ffdfa2','light');
    wax(.581,.009,.015,.033,'#fff3ae','light');
    wax(.609,.015,.001,.026,'#ffe297','light');
    torus(x,.595,z,.049,.0028,'#ffeece','metal');
    for (let i = 0; i < 10; i++) {
      const a = i*Math.PI/5;
      box(x+.048*Math.sin(a),.542,z+.048*Math.cos(a),.003,.103,.003,'#ffdd99','metal');
    }
    lights.push({x,y:.326,z,w:.54,h:.54});
  }

  function table(x,z,width,depth) {
    shadow(x,z,width+.45,depth+.45);
    const leg = mint || kilim ? .034 : .064;
    for (const dx of signs) for (const dz of signs) {
      const lx = x + dx*(width/2-.069), lz = z + dz*(depth/2-.069);
      box(lx,.215,lz,leg,.42,leg,trim,finish);
      box(lx,.018,lz,leg+.003,.036,leg+.003,brass,'metal');
      shadow(lx,lz,.2,.2,.009,.45);
    }
    rounded(x,.416,z,width-.094,.043,depth-.094,.009,trim,finish);
    rounded(x,.454,z,width,.052,depth,.014,top,mint?'marble':'wood');
    const cx = x-width*.22, cz = z+depth*.22;
    plant(cx + (width >= depth ? .172 : 0),cz - (depth > width ? .172 : 0),.21,.48);
    candle(cx,cz);
  }

  return { sofa, table, stool, plant };
}
