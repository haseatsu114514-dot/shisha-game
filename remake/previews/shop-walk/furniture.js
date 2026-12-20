// 店ごとに木部・張り地・金物を替える。寸法はメートル。
export function furniture(scene, shop) {
  const { box, rounded, cylinder, lathe, torus, quad, shadow, lights, print } = scene;
  const mint = shop === 'peppermint', kilim = shop === 'kemuriya';
  const wood = mint ? '#8ba696' : '#87431f', brass = mint ? '#d99854' : '#aa713e';
  const fabric = mint ? '#bdceba' : kilim ? '#b54229' : '#79693c';
  const seam = mint ? '#e5dfc5' : kilim ? '#e2a856' : '#a8884c';
  const top = mint ? '#ffe9dc' : kilim ? '#b16b32' : '#a45927';
  const trim = mint ? '#c59968' : kilim ? '#44322b' : wood;
  const finish = mint || kilim ? 'metal' : 'wood';
  const signs = [-1, 1];
  // 元の背景絵から布地だけを引く。座面・背・クッションを別の曲面に張る。
  const covers = kilim ? [[1436,571,134,106],[1586,570,146,106],[1226,485,71,62]]
    : mint ? [[1379,501,77,111]] : [[823,410,60,55],[898,410,52,54]];
  function upholstery(point, [left,top,w,h], brightness, steps, back) {
    const grid = (side) => Array.from({length:steps+1}, (_,i) =>
      Array.from({length:steps+1}, (_,j) => point(2*i/steps-1, 1-2*j/steps,side)));
    const front = grid(1), rear = back && grid(-1);
    for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
      const corners = g => [g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]];
      print(...corners(front), [left+i*w/steps,top+j*h/steps,w/steps,h/steps], brightness);
      if (back) quad(...corners(rear),back,'cloth');
    }
  }

  function pillow(point, u, tilt, pale, front) {
    const cloth = mint ? pale ? [1594,538,59,77] : [1273,528,78,79]
      : kilim ? [1849,619,63,53] : pale ? [256,529,49,54] : [438,497,37,27];
    const size = kilim ? .161 : .204;
    const skin = (a,b,sign) => {
      const puff = Math.sqrt(Math.max(0,(1-a*a)*(1-b*b)));
      const dx = size * (a * (.91+.09*b*b) - tilt*b);
      const dy = size * (b * (.88+.12*a*a) + tilt*a);
      return point(u+dx,.642+dy,front-dy*.4+dx*tilt+sign*.103*puff);
    };
    upholstery(skin, cloth, 1.08, 8, mint?'#da8e83':pale?'#d49d6e':'#b56036');
  }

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
    // 縁の粒飾りは表側に並ぶので、斜めからも厚みが見える。
    for (let i = 0; i < 32; i++) {
      cylinder(...edge(i,.97,.022), .011,.011,.019,'#ffdbac',6,'cloth');
    }
    cylinder(...point(0,.649,.106),.012,.012,.024,'#fcba9b',8,'cloth');
  }

  function sofa(x, z, width, wall) {
    // u は壁に平行、v は通路側が正。背もたれの傾斜に織柄も合わせる。
    const side = wall === 'left' ? 1 : wall === 'right' ? -1 : 0;
    const yaw = -side * Math.PI / 2;
    const point = (u,y,v) => side ? [x + v * side, y, z + u * side] : [x + u, y, z - v];
    const pad = (u,y,v,w,h,d,r,c,m,tilt=0) => rounded(...point(u,y,v), w,h,d,r,c,m,tilt,yaw);
    shadow(x, z, side ? 1.37 : width + .6, side ? width + .6 : 1.37);
    pad(0,.225,0,width-.03,.18,.8,.018,wood,mint?'cloth':side?'woodZ':'woodX');
    pad(0,.48,-.361,width-.04,.49,.105,.028,wood,mint?'cloth':'wood');
    for (const sign of signs) {
      const end = sign * (width / 2 - .069);
      for (const v of [-.335, .335]) {
        cylinder(...point(end,.074,v), .031,.047,.148,trim,8,finish);
        cylinder(...point(end,.017,v), .033,.035,.034,brass,8,'metal');
      }
      pad(end,.424,0,.138,.408,.84,mint ? .054 : .016,mint?fabric:wood,mint?'cloth':'wood');
      if (!mint) {
        pad(end,.631,0,.138,.039,.84,.01,top,side?'woodX':'woodZ');
        pad(end,.323,.368,.139,.574,.102,.008,wood,'wood');
        pad(end,.622,.002,.141,.012,.832,.004,'#db8b42',side?'woodX':'woodZ');
      }
    }
    const count = Math.max(1, Math.round(width / .78)), w = (width - .268) / count;
    for (let i = 0; i < count; ++i) {
      const u = (i - (count - 1) / 2) * w;
      pad(u,.38,.056,w-.004,.151,.722,.035,fabric,'cloth');
      pad(u,.685,-.296,w-.003,.482,.169,.042,fabric,'cloth',.137);
      const cover = covers[i % covers.length];
      // 張り地の端は芯材に差し込み、傾斜した背と座面に丸みをつける。
      const bulge = (a,b) => (1-a**8)*(1-b**8);
      const along = a => u+a*(w/2-.008);
      const back = (a,b) => point(along(a), .685+.235*b, -.237-.032*b+.095*bulge(a,b));
      const seat = (a,b) => point(along(a), .433+.051*bulge(a,b), .111-.293*b);
      upholstery(back,cover,mint ? 1.04 : kilim ? 1.13 : 1.45,12);
      if (kilim) {
        upholstery(seat,cover,1.12,10);
        const front = (a,y) => point(along(a),y,.418);
        print(front(-1,.414),front(1,.414),front(1,.345),front(-1,.345),[1437,656,132,19],1.08);
      }
      const seamAt = (s,dy) => point(u + s*(w-.098), .404 + .028*s*s + dy, .418);
      for (let s = -.5; s < .5; s += .25)
        quad(seamAt(s,0),seamAt(s+.25,0),seamAt(s+.25,.005),seamAt(s,.005),seam,'cloth');
    }
    for (const sign of kilim ? [1] : signs) {
      pillow(point,sign*(width/2-.379),sign*.14,sign === 1 && side !== 0 && z>3,-.013);
    }
    if (!kilim && !side) pillow(point,-width/2+.68,.105,true,.065);
    if (mint) heart(point);
  }

  function stool(x,z) {
    shadow(x,z,.72,.72);
    const disk = (y,r1,r2,h,c,m) => cylinder(x,y,z,r1,r2,h,c,18,m);
    if (mint) {
      disk(.016,.188,.183,.032,brass,'metal');
      disk(.054,.173,.044,.048,brass,'metal');
      disk(.337,.038,.028,.54,brass,'metal');
      disk(.071,.052,.046,.021,brass,'metal');
      disk(.235,.041,.041,.037,brass,'metal');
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
      rounded(x+.154,.927,z,.061,.294,.38,.025,'#b06835','leather',0,0,-.113);
      rounded(x+.186,1.046,z,.025,.026,.343,.012,brass,'metal');
      for (const sign of signs) {
        box(x+sign*.122,.24,z,.021,.023,.25,trim,'metal');
        rounded(x+.164,.837,z+sign*.161,.025,.426,.025,.008,trim,'metal',0,0,-.162);
      }
      return;
    }
    torus(x,.236,z,.164,.0115,brass,'metal');
    const seat = mint ? '#eb9f90' : fabric;
    disk(.605,.174,.198,.052,mint?brass:wood,finish);
    lathe(x,0,z,[[.186,.626],[.199,.638],[.204,.65],[.202,.681],[.194,.699],
      [.169,.712],[.102,.72],[0,.721]],seat,'leather',24);
    torus(x,.691,z,.197,.004,mint?'#ffe0c1':seam,'leather');
  }

  function plant(x,z,height,y=0) {
    const large = height > .6, succulent = height < .3;
    const r = height * (large ? .11 : .215), pot = height * (large ? .23 : .446);
    const band = (t,a,b,h,c,m) => cylinder(x,y+t*pot,z,r*a,r*b,pot*h,c,12,m);
    shadow(x,z,4*r,4*r,y + (y ? .002 : .008));
    band(.047,.67,.7,.094,trim,finish);
    band(.48,.7,1,.8,mint?'#ebd6bc':'#b76a39',mint?'marble':'metal');
    band(.918,1.045,1.045,.132,brass,'metal');
    band(.98,.94,.94,.029,'#36241b');
    const stem = (height-pot)*.724;
    if (!succulent) cylinder(x,y+pot+stem/2,z,.013*height,.006*height,stem,'#5d512f',7,'wood');
    // 葉を少しずつ回し、主脈に沿って曲げる。卓上は背の低い多肉植物。
    const count = large ? 33 : succulent ? 17 : 20;
    for (let i = 0; i < count; i++) {
      const t = i / (count-1), a = i*2.4 + x + z;
      const length = (succulent ? .38 : .267) * (1 - t*.56) * (1 + .1*Math.sin(a*5));
      const root = y + pot + (succulent ? 0 : (.17 + t * .55)*(height-pot));
      const lift = y + height - root;
      const leaf = (s,edge) => {
        const arch = Math.sin(s*Math.PI);
        const w = edge * (.002 + arch * (large ? .058 : .083));
        const h = Math.min(y+height, root + lift*s*(.06 + t*.94) + height*(arch*.097 - Math.abs(w)*.43));
        return [x + (s*length*Math.cos(a)-w*Math.sin(a))*height, h,
          z + (s*length*Math.sin(a)+w*Math.cos(a))*height];
      };
      for (let k = 0; k < 4; k++) for (const e of signs) {
        const l = k/4, b = (k+1)/4;
        const color = e < 0 ? (i%2?'#495931':'#758040') : (i%2?'#7c893f':'#a6a648');
        quad(leaf(l,0),leaf(l,e),leaf(b,e),leaf(b,0),color,'leaf');
      }
    }
  }

  function candle(x,z) {
    shadow(x,z,.224,.224,.482,.49);
    const wax = (y,r1,r2,h,c,m) => cylinder(x,y,z,r1,r2,h,c,12,m);
    wax(.486,.044,.042,.012,'#9b673b','metal');
    wax(.526,.041,.042,.07,'#ff922c','light');
    wax(.561,.04,.04,.006,'#ffcc83','light');
    lathe(x,.563,z,[[.004,0],[.014,.014],[.011,.027],[.001,.048]],'#ffdf78','light',10);
    torus(x,.607,z,.043,.002,'#ffe7ae','glass');
    for (let i = 0; i < 5; i++) {
      const a = i*2*Math.PI/5;
      box(x+.043*Math.sin(a),.548,z+.043*Math.cos(a),.0026,.117,.003,'#ffdfac','glass');
    }
    lights.push({x,y:.27,z,w:.62,h:.62});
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
    rounded(x,.418,z,width-.056,.052,depth-.056,.007,trim,finish);
    rounded(x,.458,z,width,.044,depth,.008,top,mint?'marble':width>depth?'woodX':'woodZ');
    if (mint) {
      for (const side of signs) box(x+side*(width/2-.069),.044,z,.024,.023,depth-.136,trim,'metal');
    }
    const cx = x-width*.22, cz = z+depth*.22;
    plant(cx + (width >= depth ? .172 : 0),cz - (depth > width ? .172 : 0),.21,.48);
    candle(cx,cz);
  }

  return { sofa, table, stool, plant };
}
