import { surfaces } from './surfaces.js';
import { vertex, fragment, materials, grainPixels, contactShadows } from './shading.js';
import { rug } from './rug.js';

// Metres, +Z into the shop. Use the same camera for 3D and the HTML talk targets.
export const focalLength = (w,h) => Math.max(w*.97,h*.65);

export function view(camera, w, h) {
  const { x, y, z, yaw, pitch, zoom } = camera;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // Shift the lens for small up/down adjustments. Keeping the optical axis
  // level here preserves verticals when looking across a row of tables.
  const shift=Math.max(-.23,Math.min(.23,pitch));
  const u = Math.cos(pitch-shift), v = Math.sin(pitch-shift);
  const f = focalLength(w,h)*zoom;
  function project(px, py, pz) {
    const d = (px - x) * s + (pz - z) * c;
    const depth = d * u - (py - y) * v;
    return {
      x: w / 2 + f * ((px - x) * c - (pz - z) * s) / depth,
      y: h / 2 - f * shift - f * ((py - y) * u + d * v) / depth, depth
    };
  }
  return { eye: [x, y, z], shift, rotation: [c, s, u, v], scale: [2*f/w, 2*f/h], project };
}

const unit = [[0,0],[1,0],[1,1],[0,1]];
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
const stride = 12; // position, tint, UV, material and surface normal
const triangle = [0,1,2], pair = [0,1,2,0,2,3];

function normal(a,b,c) {
  const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
  const u=c[0]-a[0], v=c[1]-a[1], w=c[2]-a[2];
  return [y*w-z*v,z*u-x*w,x*v-y*u];
}

function mesh() {
  const data = [];
  function face(points,normals,color,mode=0,uv=unit) {
    const tint = typeof color === 'string' ? rgb(color) : color;
    const material = typeof mode === 'string' ? materials[mode] : (mode ?? 0);
    for (const i of points.length===3 ? triangle : pair) {
      const p=points[i], n=normals[i];
      data.push(p[0],p[1],p[2],tint[0],tint[1],tint[2],uv[i][0],uv[i][1],material,n[0],n[1],n[2]);
    }
  }
  function quad(a,b,c,d,color,mode,uv) {
    // The corners at the tip of a leaf or the pole of a curved shade can coincide.
    const n=normal(a,c,d);
    const axis=(n[0]||n[1]||n[2]) ? n : normal(a,b,c);
    face([a,b,c,d],[axis,axis,axis,axis],color,mode,uv);
  }
  return { data,quad,face };
}

export function room() {
  const { data, quad, face } = mesh();
  const shadows = mesh();
  const lights = [], props = [], walls = [];
  function block(x,z,w,d) { walls.push({ x,z,w,d }); }
  function box(x,y,z,w,h,d,color,material) {
    const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, n=z-d/2, f=z+d/2;
    const a=[l,t,n], e=[l,b,n], g=[r,t,n], i=[r,b,n];
    const j=[l,t,f], k=[l,b,f], m=[r,t,f], p=[r,b,f];
    quad(a,g,i,e,color,material);
    quad(j,m,p,k,color,material);
    quad(a,j,k,e,color,material);
    quad(g,m,p,i,color,material);
    quad(a,g,m,j,color,material);
    quad(e,i,p,k,color,material);
  }
  function shadow(x,z,w,d,y=.008,opacity=.65) {
    shadows.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],
      [opacity,0,0],3);
  }
  // UV coordinates refer directly to the original background painting in pixels.
  function art(a,b,c,d,[x,y,w,h],brightness=1,lit=false) {
    const tint=Array.isArray(brightness) ? brightness : [brightness,brightness,brightness];
    const mode=lit ? 2 : 1;
    quad(a,b,c,d,tint,mode,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
  }
  return { data, shadows, lights, props, walls, block, box, quad, shadow, art, print:art, ...surfaces(face) };
}

export function compileProgram(gl,vs,fs) {
  const program = gl.createProgram();
  for (const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s,code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  return program;
}

export function renderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha:false, antialias:true });
  if (!gl) throw Error('WebGL を有効にして、もう一度開いてください。');
  const compile=(vs,fs)=>compileProgram(gl,vs,fs);
  const program=compile(vertex,fragment);
  const occlusion=contactShadows(gl,compile);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const uniforms = {};
  for (const key of ['eye','rotation','scale','daylight','size','night','lamps','shift','heel']) uniforms[key] = gl.getUniformLocation(program,key);
  function texture(unit, key, source) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.uniform1i(gl.getUniformLocation(program,key),unit);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    if (source) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    } else {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,grainPixels());
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return tex;
  }
  texture(3,'grain');
  const rugs = new Map();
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
  const attributes = ['position','color','uv','mode','normal'].map(key => gl.getAttribLocation(program,key));
  function select(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let offset=0;
    for (const [i,loc] of attributes.entries()) {
      const n = [3,3,2,1,3][i];
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,offset);
      offset+=4*n;
    }
  }
  let staticCount, shadowCount;
  function load(scene, shop) {
    gl.useProgram(program);
    const mint=shop.id==='peppermint';
    // Always bind a complete texture, including when restoring inside KEMURIYA.
    if (!rugs.has(shop.id)) {
      const cloth=shop.id==='kemuriya' ? document.createElement('canvas') : rug(mint,shop.art);
      if (shop.id==='kemuriya') cloth.width=cloth.height=1;
      rugs.set(shop.id,texture(2,'textile',cloth));
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D,rugs.get(shop.id));
    gl.activeTexture(gl.TEXTURE0);
    // Cluster pendants by bay so the fragment workload stays fixed across shops.
    const bulbs=scene.lights.filter(l => l.w>.9);
    const centres=[];
    for(const z of [1.8,4.5,7.2]) for(const x of [-1.45,1.45]) {
      const nearest = bulbs.reduce((a,b) =>
        Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z) ? a : b);
      centres.push(nearest.x,nearest.y+nearest.h/2,nearest.z);
    }
    gl.uniform3fv(uniforms.lamps,centres);
    gl.uniform1f(uniforms.night,shop.id==='tonari' ? 1 : 0);
    for(const texture of textures.values()) gl.deleteTexture(texture);
    textures.clear();
    staticCount=scene.data.length/stride;
    shadowCount=scene.shadows.data.length/stride;
    gl.uniform1f(uniforms.daylight,mint ? 1 : 0);
    select(scenery);
    const geometry=new Float32Array(scene.data.length+scene.shadows.data.length);
    geometry.set(scene.data);
    geometry.set(scene.shadows.data,scene.data.length);
    gl.bufferData(gl.ARRAY_BUFFER,geometry,gl.STATIC_DRAW);
  }
  function draw(scene, camera, bg, actors) {
    gl.useProgram(program);
    occlusion?.begin(canvas.width,canvas.height);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(uniforms.eye,camera.eye);
    gl.uniform4fv(uniforms.rotation,camera.rotation);
    gl.uniform2fv(uniforms.scale,camera.scale);
    gl.uniform1f(uniforms.shift,camera.shift);
    bind(bg);
    select(scenery);
    gl.drawArrays(gl.TRIANGLES,0,staticCount);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    // Actor contact shadows have their own final range so an empty room
    // or a conversation with a single character never leaves a ghost.
    gl.drawArrays(gl.TRIANGLES,staticCount,shadowCount-scene.actorShadowCount);
    for (const person of actors)
      gl.drawArrays(gl.TRIANGLES,staticCount+person.shadowStart,scene.shadowsPerActor);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    select(dynamic);
    const sheets = mesh();
    const sprites = [...scene.props, ...actors];
    for(const sheet of [...sprites,...scene.lights]) {
      const {x,y=0,z,h,w,center=.5,top=0,bottom=1,person,image} = sheet;
      // Only accents and light halos face the eye. People keep a fixed world heading.
      const angle = sheet.angle ?? Math.atan2(x-camera.eye[0],z-camera.eye[2]);
      const lift=image ? 0 : h*.147;
      const at = (dx,dy) => [x+dx*Math.cos(angle)-lift*Math.sin(angle),y+dy,z-dx*Math.sin(angle)-lift*Math.cos(angle)];
      const left=-w*center, right=w*(1-center);
      const uv = [[0,top],[1,top],[1,bottom],[0,bottom]];
      sheets.quad(at(left,h),at(right,h),at(right,0),at(left,0),
        !image ? [.93,.44,.16] : person ? '#fffaf2' : '#ffffff', !image ? 4 : person ? 6 : 5, uv);
    }
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sheets.data),gl.DYNAMIC_DRAW);
    sprites.forEach(({image,heel=0},i) => {
      gl.uniform1f(uniforms.heel,heel/1200);
      bind(image);
      gl.drawArrays(gl.TRIANGLES,i*6,6);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,sprites.length*6,scene.lights.length*6);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    occlusion?.finish(camera.scale[1]);
  }
  return { load,draw };
}
