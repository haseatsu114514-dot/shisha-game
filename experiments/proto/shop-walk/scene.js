// Metres, +Z into the shop. Use the same camera for 3D and the HTML talk targets.
export function view(camera, w, h) {
  const { x, y, z, yaw, pitch, zoom } = camera;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const u = Math.cos(pitch), v = Math.sin(pitch);
  const f = Math.max(w * 0.93, h * 0.535) * zoom;
  function project(px, py, pz) {
    const d = (px - x) * s + (pz - z) * c;
    const depth = d * u - (py - y) * v;
    return {
      x: w / 2 + f * ((px - x) * c - (pz - z) * s) / depth,
      y: h / 2 - f * ((py - y) * u + d * v) / depth, depth
    };
  }
  return { eye: [x, y, z], rotation: [c, s, u, v], scale: [2*f/w, 2*f/h], project };
}

const vertex = `
attribute vec3 position, color;
attribute vec2 uv;
attribute float mode;
uniform vec3 eye;
uniform vec4 rotation;
uniform vec2 scale;
varying vec2 tex;
varying vec3 tint, world;
varying float kind;
void main() {
  vec3 p = position - eye;
  vec2 t = vec2(dot(p.xz, rotation.yx), p.y);
  float z = dot(t, rotation.zw * vec2(1., -1.));
  vec2 xy = vec2(dot(p.xz, rotation.xy * vec2(1., -1.)), dot(t, rotation.wz));
  gl_Position = vec4(xy * scale, z * 1.004 - .08016, z);
  world = position;
  tint = color;
  tex = uv;
  kind = mode;
}`;

const fragment = `
precision highp float;
uniform sampler2D art;
uniform vec2 size;
uniform float daylight;
varying vec3 world, tint;
varying vec2 tex;
varying float kind;

// A repeated woven rosette, with a different ground and border in each shop.
vec3 carpet(vec2 p) {
  vec2 tile = abs(fract(p * 1.75 + .5) - .5);
  vec2 leaf = abs(tile - .5);
  float diamond = tile.x + tile.y;
  float radius = length(tile);
  float petal = abs(cos(4.*atan(tile.y,tile.x+.0001)));
  vec3 flower = mix(vec3(.81,.47,.27),vec3(.96,.61,.56),daylight);
  vec3 thread = mix(vec3(.28,.20,.21),vec3(.59,.72,.60),daylight);
  vec3 base = mix(vec3(.61,.27,.21),vec3(.89,.83,.69),daylight);
  if (abs(diamond-.51)<.022 || abs(diamond-.43)<.015) base=flower;
  if (diamond<.34 && diamond>.30) base=thread;
  if (radius<.12+.095*petal || length(leaf)<.087) base=thread;
  if (radius<.10+.058*petal || length(leaf)<.061) base=flower;
  if (radius<.067) base=thread;
  if (radius<.036) base=vec3(1.,.78,.5);
  return base;
}
void main() {
  // Sprite alpha is cut out so a table in front of a character hides their feet.
  if (kind > 4.5) {
    vec4 ink = texture2D(art, tex);
    if (ink.a < .45) {
      if (kind < 5.5) discard;
      vec2 d = 5.0 / size;
      float rim = max(max(texture2D(art,tex+vec2(d.x,0)).a,texture2D(art,tex-vec2(d.x,0)).a),
                      max(texture2D(art,tex+vec2(0,d.y)).a,texture2D(art,tex-vec2(0,d.y)).a));
      if (rim < .45) discard;
      ink.rgb = vec3(1.,.91,.72);
    }
    gl_FragColor = vec4(ink.rgb * tint, 1.);
    return;
  }
  if (kind > 2.5) {
    float radius = length(tex * 2. - 1.);
    gl_FragColor = kind > 3.5
      ? vec4(tint, pow(max(0.,1.-radius), 3.))
      : vec4(.085, .04, .075, tint.r * (1. - smoothstep(.24,1.,radius)));
    return;
  }
  vec3 base = tint;
  if (kind > .5) base *= texture2D(art, tex / size).rgb;
  if (kind < -.5) base = carpet(world.xz);
  // Pools of pendant light, dark skirting at floor level and a fine plaster grain.
  vec2 cell = (fract((world.xz+vec2(1.44,.1))/vec2(2.9,2.55))-.5)*2.;
  float glow = max(0.,1.-dot(cell,cell));
  float wall = max(abs(world.x)/2.9, abs(world.z-4.25)/4.25);
  float falloff = smoothstep(.68,1.,wall);
  float light = .86 + .25*glow + .023*daylight - .12*falloff;
  light += falloff * (.34 - .17*daylight) * smoothstep(0.,2.45,world.y) * (.6+.4*cos((world.z+world.x)*3.));
  light -= .23*(1.-smoothstep(0.,.38,world.y))*falloff;
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy, vec2(.06711, .00583))))-.5;
  vec3 rgb = base * (vec3(light) + vec3(.08,.014,-.012)*(1.-daylight)) + grain*.034;
  if (kind > 1.5) rgb = base;
  gl_FragColor = vec4(rgb, 1.);
}`;

const unit = [[0,0],[1,0],[1,1],[0,1]];
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
const shade = (color, k) => rgb(color).map(a => a*k);

function mesh() {
  const data = [];
  function quad(a,b,c,d, color, mode = 0, uv = unit) {
    const tint = typeof color === 'string' ? rgb(color) : color;
    const corners = [a,b,c,d];
    for (const i of [0,1,2,0,2,3]) data.push(...corners[i], ...tint, ...uv[i], mode);
  }
  return { data, quad };
}

export function room() {
  const { data, quad } = mesh();
  const shadows = mesh();
  const lights = [], props = [], walls = [];
  function block(x,z,w,d) { walls.push({ x,z,w,d }); }
  function box(x,y,z,w,h,d,color) {
    const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, n=z-d/2, f=z+d/2;
    const a=[l,t,n], e=[l,b,n], g=[r,t,n], i=[r,b,n];
    const j=[l,t,f], k=[l,b,f], m=[r,t,f], p=[r,b,f];
    quad(a,g,i,e,shade(color,.96));
    quad(j,m,p,k,shade(color,.9));
    quad(a,j,k,e,shade(color,.82));
    quad(g,m,p,i,shade(color,.86));
    quad(a,g,m,j,shade(color,1.12));
    quad(e,i,p,k,shade(color,.61));
  }
  function cylinder(x,y,z,r1,r2,h,color,sides=16) {
    const point = (a,r,dy) => [x+Math.cos(a)*r,y+dy,z+Math.sin(a)*r];
    for(let i=0; i<sides; i++) {
      const a=i*Math.PI*2/sides, b=(i+1)*Math.PI*2/sides;
      const l=point(a,r1,-h/2), r=point(b,r1,-h/2);
      const t=point(a,r2,h/2), u=point(b,r2,h/2);
      quad(l,r,u,t,shade(color,.86+.19*Math.cos(a+1.2)));
      if(r2) quad(t,u,[x,y+h/2,z],t,shade(color,1.12));
      if(r1) quad(l,r,[x,y-h/2,z],l,shade(color,.62));
    }
  }
  function shadow(x,z,w,d,y=.008,opacity=.65) {
    shadows.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],
      [opacity,0,0],3);
  }
  // UV coordinates refer directly to the original background painting in pixels.
  function art(a,b,c,d,[x,y,w,h],brightness=1,lit=false) {
    quad(a,b,c,d,[brightness,brightness,brightness],lit?2:1,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
  }
  return { data, shadows, lights, props, walls, block, box, cylinder, quad, shadow, art };
}

export function renderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha:false, antialias:true });
  if (!gl) throw Error('WebGL を有効にして、もう一度開いてください。');
  const program = gl.createProgram();
  function shader(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s,code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,vertex);
  shader(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const uniforms = {};
  for (const key of ['eye','rotation','scale','daylight','size']) uniforms[key] = gl.getUniformLocation(program,key);
  const textures = new Map();
  function bind(image) {
    if (!textures.has(image)) {
      textures.set(image,gl.createTexture());
      gl.bindTexture(gl.TEXTURE_2D,textures.get(image));
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    }
    gl.bindTexture(gl.TEXTURE_2D,textures.get(image));
    gl.uniform2f(uniforms.size,image.width,image.height);
  }
  const scenery = gl.createBuffer(), dynamic = gl.createBuffer();
  const attributes = ['position','color','uv','mode'].map(key => gl.getAttribLocation(program,key));
  function select(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let offset=0;
    for (const [i,loc] of attributes.entries()) {
      const n = [3,3,2,1][i];
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,offset);
      offset+=4*n;
    }
  }
  let staticCount, shadowCount;
  function load(scene, daytime) {
    for(const texture of textures.values()) gl.deleteTexture(texture);
    textures.clear();
    staticCount=scene.data.length/9;
    shadowCount=scene.shadows.data.length/9;
    gl.uniform1f(uniforms.daylight,daytime?1:0);
    select(scenery);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(scene.data.concat(scene.shadows.data)),gl.STATIC_DRAW);
  }
  function draw(scene, camera, bg, actors) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(uniforms.eye,camera.eye);
    gl.uniform4fv(uniforms.rotation,camera.rotation);
    gl.uniform2fv(uniforms.scale,camera.scale);
    bind(bg);
    select(scenery);
    gl.drawArrays(gl.TRIANGLES,0,staticCount);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,staticCount,shadowCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    select(dynamic);
    const sheets = mesh();
    const sprites = [...scene.props, ...actors];
    for(const sheet of [...sprites,...scene.lights]) {
      const {x,y=0,z,h,w,center=.5,top=0,bottom=1,person,image} = sheet;
      const angle = Math.atan2(x-camera.eye[0],z-camera.eye[2]);
      const at = (dx,dy) => [x+dx*Math.cos(angle),y+dy,z-dx*Math.sin(angle)];
      const left=-w*center, right=w*(1-center);
      const uv = [[0,top],[1,top],[1,bottom],[0,bottom]];
      sheets.quad(at(left,h),at(right,h),at(right,0),at(left,0),
        !image ? [.55,.29,.08] : person ? '#fffaf2' : '#ffffff', !image ? 4 : person ? 6 : 5, uv);
    }
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sheets.data),gl.DYNAMIC_DRAW);
    sprites.forEach(({image},i) => {
      bind(image);
      gl.drawArrays(gl.TRIANGLES,i*6,6);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,sprites.length*6,scene.lights.length*6);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return { load,draw };
}
