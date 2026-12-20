// The numbered modes are shared with the renderer for art, cutouts and lights.
export const materials = {
  wood:7, woodX:8, metal:9, cloth:10, leaf:11, marble:12, leather:13, light:14,
  rug:15, glass:16, woodZ:17, plaster:18, tile:19,
};

export const vertex = `
attribute vec3 position, color, normal;
attribute vec2 uv;
attribute float mode;
uniform vec3 eye;
uniform vec4 rotation;
uniform vec2 scale;
varying vec2 tex;
varying vec3 tint, world, surface;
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
  surface = normal;
}`;

export const fragment = `
precision highp float;
uniform sampler2D art, photo, textile, grain;
uniform vec2 size;
uniform vec3 eye;
uniform vec3 lamps[6];
uniform float daylight, night;
varying vec3 world, tint, surface;
varying vec2 tex;
varying float kind;

vec2 mirrored(vec2 uv) { return abs(fract(uv*.5)*2.-1.); }
vec3 timber(vec2 st) {
  // The foreground planks of the night photograph provide continuous wood grain.
  vec2 uv = mirrored(st * vec2(1.55,.88));
  vec3 timber = texture2D(photo,(vec2(317.,1590.)+uv*vec2(420.,310.))/vec2(1080.,1920.)).rgb;
  return (.27 + timber*vec3(1.78,2.42,3.47));
}

vec3 lighting(vec3 base, vec3 n, vec3 v, float gloss, float shine, float noise) {
  vec3 ambient = mix(vec3(.073,.071,.109),vec3(.32,.35,.36),daylight);
  vec3 sum = ambient * (1. + n.y*.24);
  vec3 highlights = vec3(0.);
  vec3 warm = mix(vec3(1.,.69,.43),vec3(1.,.87,.75),daylight);
  for (int i=0;i<6;i++) {
    vec3 d = lamps[i]-world;
    float dist2 = dot(d,d);
    vec3 l = d*inversesqrt(max(.001,dist2));
    vec3 power = warm * (1.44-.48*daylight) / (dist2+.56);
    float nl = max(0.,dot(n,l));
    float spec = max(.0001,dot(n,normalize(v+l)));
    sum += power*(.03 + nl);
    highlights += power*pow(spec,shine)*nl;
  }
  // Light from windows, shelf strips and the pools at the back of the room.
  float edge = max(abs(world.x)/2.9, abs(world.z-4.25)/4.25);
  float bar = (night*2.-1.)*world.x;
  float strip = exp(-3.8*abs(world.y-1.44))*smoothstep(1.2,2.7,bar);
  float sconce = exp(-2.*length(vec2(abs(world.x)-1.26,world.y-1.96))) * smoothstep(6.,8.5,world.z);
  sum += warm * (strip*1.7 + sconce*2.4);
  sum += vec3(.15,.24,.47) * night * (1.-n.x) * smoothstep(-.6,2.8,-world.x);
  sum *= (1.-.33*smoothstep(.82,1.,edge))*(.62+.38*smoothstep(0.,.4,world.y+.20*abs(n.y)));
  // Reflected pendant pools across the floor, soft shadows at the base of the walls.
  float ceiling = smoothstep(2.85,3.3,world.y);
  float corners = smoothstep(2.16,2.89,abs(world.x))*smoothstep(3.38,4.24,abs(world.z-4.25));
  sum *= 1.-.58*corners-.18*ceiling;
  if (world.y<.05) {
    float pool=cos(world.z*2.73 + 1.9)*.43+.55;
    sum *= (.40 + .31*daylight + .98*pool) * (1.-.48*smoothstep(1.,1.8,abs(world.x)));
    sum += warm * .22 * pool * exp(-3.*world.x*world.x);
  }
  float rim = pow(1.-clamp(dot(n,v),0.,1.),4.);
  // Use the shop photo as a blurred reflection in varnish, brass and glass.
  vec3 ray = reflect(-v,n);
  vec3 reflection = texture2D(photo,vec2(.5+ray.x*.45,.5-ray.y*.44)).rgb;
  reflection = mix(vec3(.16,.09,.055),reflection,.34);
  vec3 luster = highlights*(1.6+shine*.018) + reflection*(.4+rim*1.6);
  vec3 color = base*sqrt(sum) + gloss*luster*(.83+noise*.34);
  // Soft shoulder on bright highlights.
  return min(color,.81) + .19*(1.-exp(-max(vec3(0.),color-.81)*5.26));
}

void main() {
  float m = floor(kind+.5);
  if (m==5. || m==6.) {
    vec4 ink = texture2D(art, tex);
    if (ink.a < .45) {
      if (m==5.) discard;
      vec2 d = 4.0 / size;
      float rim = max(max(texture2D(art,tex+vec2(d.x,0)).a,texture2D(art,tex-vec2(d.x,0)).a),
                      max(texture2D(art,tex+vec2(0,d.y)).a,texture2D(art,tex-vec2(0,d.y)).a));
      if (rim < .45) discard;
      ink.rgb = vec3(1.,.88,.66);
    }
    vec3 light = mix(vec3(.99,.93,.86),vec3(1.),daylight);
    light *= .84+.16*smoothstep(.0,1.12,world.y);
    if (m==5.) light *= vec3(.79,.72,.65);
    gl_FragColor = vec4(ink.rgb * tint * light, 1.);
    return;
  }
  if (m==3. || m==4.) {
    float radius = length(tex * 2. - 1.);
    gl_FragColor = m==4.
      ? vec4(tint, exp(-radius*5.5)*max(0.,1.-radius))
      : vec4(.045,.023,.039,tint.r*(1.-smoothstep(.16,1.,radius)));
    return;
  }
  vec3 v = normalize(eye-world);
  vec3 n = normalize(surface);
  if (dot(n,v)<0.) n = -n;
  vec3 base = tint;
  if (m==1. || m==2.) base *= texture2D(art,tex/size).rgb;
  if (m==22. || m==23.) {
    base *= texture2D(photo,tex/vec2(1080.,1920.)).rgb;
    if (m==22.) base *= vec3(.86,.95,1.12);
    else base = base*1.09 + vec3(.30,.19,.10)*pow(abs(dot(n,v)),5.);
  }
  if (m==14.) base = base*1.04 + vec3(.5,.49,.51)*pow(abs(dot(n,v)),3.);
  if (m==2. || m==22. || m==23. || m==14.) {
    gl_FragColor=vec4(base,1.);
    return;
  }
  vec3 an = abs(n);
  vec2 st = an.y>.65 ? world.xz : vec2(an.x>an.z ? world.z : world.x,world.y);
  vec3 fleck = texture2D(grain,st*1.45).rgb;
  float gloss = .012;
  float shine = 45.;
  if (m==7. || m==8. || m==17.) {
    if (m==8. || (m==17. && an.x>.65)) st=st.yx;
    base *= timber(st)*(.9+.19*fleck.g);
    gloss=.145;
    shine=95.;
  } else if (m==9.) {
    base *= .88+.24*fleck.g;
    gloss=.47;
    shine=155.;
  } else if (m==10. || m==13. || m==15.) {
    if (m==15.) base=texture2D(textile,tex).rgb;
    base *= .81+.36*fleck.r;
    base += .075*pow(1.-max(dot(n,v),0.),3.);
    gloss=m==13. ? .18 : .009;
  } else if (m==11.) {
    base *= .74+.52*fleck.b;
    gloss=.18;
  } else if (m==12. || m==19.) {
    vec3 stone = texture2D(grain,st*.32).rgb;
    float vein = 1.-smoothstep(.004,.078,abs(stone.b+fleck.b*.13-.6));
    base *= .89+.19*stone.g-.11*vein;
    gloss=m==12. ? .29 : .21;
    shine=105.;
  } else if (m==16.) {
    gloss=.41;
    shine=195.;
  } else if (m==18.) {
    base *= .81+.23*fleck.b+.15*fleck.r;
  }
  n = normalize(n + (fleck-.5)*.048);
  gl_FragColor = vec4(lighting(base,n,v,gloss,shine,fleck.r),1.);
}`;

// Three scales of seamless grain for plaster, fibres and highlights.
export function grainPixels() {
  let seed=17;
  const sample = () => {
    seed=(1664525*seed+1013904223)>>>0;
    return seed>>>24;
  };
  const noise = Uint8Array.from({length:512*512},sample);
  const pixels = new Uint8Array(512*512*4);
  function smooth(x,y,n) {
    const ix=Math.floor(x), iy=Math.floor(y);
    const q=(i,j)=>noise[(j%n)*512+(i%n)];
    const mix=(a,b,t)=>a+t*(b-a);
    return mix(mix(q(ix,iy),q(ix+1,iy),x-ix),mix(q(ix,iy+1),q(ix+1,iy+1),x-ix),y-iy);
  }
  for (let i=0;i<noise.length;i++) {
    const x=i%512, y=i>>9;
    pixels[4*i]=noise[i];
    pixels[4*i+1]=smooth(x/3.2,y/3.2,160);
    let value=0;
    for (let s=64;s>=4;s/=2) value+=smooth(x/s,y/s,512/s)*Math.sqrt(s);
    pixels[4*i+2]=value/22.5;
    pixels[4*i+3]=255;
  }
  return pixels;
}

// Paired depth samples pick out inside corners without darkening flat, sloped planes.
// Skip this pass on browsers without depth textures.
export function contactShadows(gl, compile) {
  if (!gl.getExtension('WEBGL_depth_texture')) return null;
  const pass = compile(`
    attribute vec2 xy;
    varying vec2 uv;
    void main() {
      gl_Position=vec4(xy,0.,1.);
      uv=xy*.5+.5;
    }`,`
    precision highp float;
    uniform sampler2D frame, depth;
    uniform vec2 pixel;
    uniform float focal;
    varying vec2 uv;
    float z(vec2 p) {
      return .04008/(1.002-texture2D(depth,p).r);
    }
    float slope(float a, float span) {
      return a*inversesqrt(a*a+span*span);
    }
    void main() {
      vec3 color=texture2D(frame,uv).rgb;
      float d=z(uv);
      float ao=0.;
      // Rotate the pattern across pixels so chair and shelf edges cast soft shadows.
      float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
      vec2 ray=vec2(cos(angle),sin(angle));
      for (int i=0;i<7;i++) {
        float r=(.016+.028*float(i));
        vec2 stepUV=ray*max(1.5,r/d*focal)*pixel;
        float a=d-z(uv+stepUV);
        float b=d-z(uv-stepUV);
        float crease=max(0.,slope(a,r)+slope(b,r)-.035);
        ao+=crease*(1.-smoothstep(.08,.65,max(abs(a),abs(b))));
        ray=mat2(-.737,.676,-.676,-.737)*ray;
      }
      color*=exp(-ao*.153);
      color=(color-.34)*1.083+.34;
      gl_FragColor=vec4(color,1.);
    }`);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const target=gl.createFramebuffer();
  const color=gl.createTexture(), depth=gl.createTexture();
  const pixel=gl.getUniformLocation(pass,'pixel'), focal=gl.getUniformLocation(pass,'focal');
  const position=gl.getAttribLocation(pass,'xy');
  gl.useProgram(pass);
  gl.uniform1i(gl.getUniformLocation(pass,'frame'),4);
  gl.uniform1i(gl.getUniformLocation(pass,'depth'),5);
  let width=0, height=0, available=true;
  function attach(unit,texture,slot,format,type) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,filter,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,format,width,height,0,format,type,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,texture,0);
  }
  function begin(w,h) {
    if (!available) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    if (width===w && height===h) return;
    width=w; height=h;
    attach(4,color,gl.COLOR_ATTACHMENT0,gl.RGBA,gl.UNSIGNED_BYTE);
    attach(5,depth,gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);
    gl.activeTexture(gl.TEXTURE0);
    available=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    if (!available) gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function finish(scale) {
    if (!available) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(pass);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform2f(pixel,1/width,1/height);
    gl.uniform1f(focal,scale*height*.5);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
  return {begin,finish};
}
