// Surface modes shared by the room builder and the painting shader.
export const materials = {
  wood:7, woodX:8, metal:9, cloth:10, leaf:11, marble:12, leather:13, light:14,
  rug:15, glass:16, woodZ:17, plaster:18, tile:19, paper:20, city:21
};

export const vertex = `
attribute vec3 position, color, normal;
attribute vec2 uv;
attribute float mode;
uniform vec3 eye;
uniform vec4 rotation;
uniform vec2 scale;
uniform float shift;
varying vec2 tex;
varying vec3 tint, world, surface;
varying float kind;
void main() {
  vec3 p = position - eye;
  vec2 t = vec2(dot(p.xz, rotation.yx), p.y);
  float z = dot(t, rotation.zw * vec2(1., -1.));
  vec2 xy = vec2(dot(p.xz, rotation.xy * vec2(1., -1.)), dot(t, rotation.wz));
  xy.y+=shift*z;
  gl_Position = vec4(xy * scale, z * 1.004 - .08016, z);
  world = position;
  tint = color;
  tex = uv;
  kind = mode;
  surface = normal;
}`;

export const fragment = `
precision highp float;
uniform sampler2D art, textile, grain;
uniform vec2 size;
uniform vec3 eye, lamps[6];
uniform float daylight, night, heel;
varying vec3 world, tint, surface;
varying vec2 tex;
varying float kind;

vec2 mirrored(vec2 p) { return abs(fract(p*.5)*2.-1.); }
float square(float x){return x*x;}

void main() {
  float m=floor(kind+.5);
  if (m==5. || m==6.) {
    // The left boot is drawn higher on two of the sheets. Its lower leg
    // has a separate transparent margin. Align that sole once in sprite UVs.
    vec2 coord=tex;
    if(m==6. && tex.x<480./896.) coord.y-=heel*clamp((tex.y-.75)/.226,0.,1.);
    vec4 ink=texture2D(art,coord);
    if(ink.a<.45) discard;
    vec3 light=mix(vec3(1.,.946,.89),vec3(1.,.985,.98),daylight);
    light*=.80+.20*smoothstep(0.,1.12,world.y);
    if (m==5.) light*=vec3(.85,.78,.74);
    gl_FragColor=vec4(ink.rgb*tint*light,1.);
    return;
  }
  if(m==3. || m==4.) {
    float radius=length(tex*2.-1.);
    gl_FragColor=m==4.
      ? vec4(tint,exp(-radius*6.7)*max(0.,1.-radius))
      : vec4(.115,.044,.033,tint.r*(1.-smoothstep(.09,1.,radius)));
    return;
  }
  vec3 base=tint;
  if(m==1. || m==2.) base*=texture2D(art,tex/size).rgb;
  if(m==2. || m==14.) {
    gl_FragColor=vec4(base,1.);
    return;
  }
  vec3 v=normalize(eye-world), n=normalize(surface);
  if(dot(n,v)<0.) n=-n;
  vec3 an=abs(n);
  vec2 st=an.y>.65 ? world.xz : vec2(an.x>an.z ? world.z : world.x,world.y);
  if(m==21.) {
    // Project the ray through the sash onto the buildings outside. The view
    // changes behind the window frame while walking alongside the sofa.
    vec3 outside=world-v*(1.85/max(.16,dot(n,v)));
    float x=an.x>.5 ? -outside.z : outside.x;
    float q=mod(x*.76,2.);
    float h=clamp((outside.y+.26)/4.3,0.,1.);
    vec2 nearBlock=vec2(5.+72.*clamp((q-.42)/1.16,0.,1.),mix(411.,72.,h));
    vec2 farBlock=vec2(114.+78.*clamp((mod(q+1.,2.)-.42)/1.16,0.,1.),mix(411.,111.,h));
    float join=smoothstep(.42,.58,abs(q-1.));
    vec3 sky=mix(texture2D(art,nearBlock/size).rgb,texture2D(art,farBlock/size).rgb,join);
    gl_FragColor=vec4(sky*vec3(.98,1.,1.13)+vec3(.02,.008,.01),1.);
    return;
  }
  vec3 fleck=texture2D(grain,st*1.23).rgb;
  float gloss=.009;
  if(m==7. || m==8. || m==17.) {
    if(m==8. || (m==17. && an.x>.65)) st=st.yx;
    vec3 rings=texture2D(grain,st*vec2(1.38,.16)+fleck.b*.018).rgb;
    base*=.82+.25*rings.b+.065*rings.g+.09*fleck.g;
    gloss=.20;
  } else if(m==9. || m==16.) {
    gloss=.59;
  } else if(m==10. || m==13. || m==15.) {
    if(m==15.) base=texture2D(textile,tex).rgb;
    base*=.91+.18*fleck.r;
    gloss=m==13. ? .24 : .016;
  } else if(m==11.) {
    base*=.79+.40*fleck.b;
    gloss=.12;
  } else if(m==12. || m==19.) {
    vec3 stone=texture2D(grain,st*.58).rgb;
    if(m==19. && daylight>.5) {
      // Terrazzo flecks from the foreground of PEPPERMINT.
      base=texture2D(art,(vec2(15.,1031.)+mirrored(st*vec2(.86,3.9))*vec2(189.,48.))/size).rgb;
      base=mix(base,vec3(.97,.83,.72),.29);
    } else {
      float vein=1.-smoothstep(.004,.08,abs(stone.b+fleck.b*.13-.6));
      base*=.91+.20*stone.g-.12*vein;
    }
    gloss=m==12. ? .29 : .15;
  } else if(m==18.) {
    base*=.91+.144*fleck.b+.046*fleck.r;
  } else if(m==20.) {
    // KEMURIYA's repeating damask, between the bookcase and the artwork.
    base=texture2D(art,(vec2(1218.,269.)+mirrored(st*1.45)*vec2(144.,199.))/size).rgb;
  }

  // Warm pendants, strips under the cabinets and grazing light from the windows.
  vec3 warm=mix(vec3(1.,.72,.43),vec3(1.,.89,.81),daylight);
  vec3 ambient=mix(vec3(.39,.345,.32),vec3(.62,.64,.635),daylight);
  vec3 light=ambient*(1.+.18*n.y);
  float specular=0.;
  for(int i=0;i<6;i++) {
    vec3 d=lamps[i]-world;
    float d2=dot(d,d);
    vec3 l=d*inversesqrt(max(.001,d2));
    float power=(1.38-daylight*.64)/(d2+.59);
    float cosine=max(0.,dot(n,l));
    light+=warm*power*(.055+cosine);
    float a=max(0.,dot(n,normalize(l+v)));
    float sharp=square(square(square(square(square(a)))));
    specular+=sharp*sharp*power*cosine;
  }
  float side=world.x*(night*2.-1.);
  float strip=smoothstep(1.28,2.7,side)*exp(-3.6*abs(world.y-1.49));
  float sconce=smoothstep(6.6,8.4,world.z)*exp(-1.9*length(vec2(abs(world.x)-1.35,world.y-2.04)));
  light+=warm*(strip*1.7+sconce*.86);
  float ends=smoothstep(3.4,4.25,abs(world.z-4.25));
  float wall=smoothstep(2.24,2.92,abs(world.x));
  light*=1.-.20*max(ends,wall)-.23*ends*wall;
  light*=.81+.19*smoothstep(.0,.46,world.y+.4*an.y);
  if(world.y<.06) {
    float beam=world.z+.55*world.x;
    float stripe=1.-smoothstep(.59,.76,abs(mod(beam+.19,2.66)-1.33));
    float pool=.5-.5*cos(2.72*world.z+.37);
    float edge=1.-smoothstep(.88,1.92,abs(world.x));
    light*=.52+.26*daylight+.24*edge;
    light+=warm*edge*(.59*pool+.68*night*stripe);
  }
  float rim=square(square(1.-clamp(dot(n,v),0.,1.)));
  vec3 reflected=reflect(-v,n);
  float glint=square(square(.5+.5*cos(8.*reflected.x+3.*reflected.y)));
  vec3 shine=vec3(.21,.16,.09)+warm*(2.65*specular+rim*(.27+.68*glint));
  vec3 color=base*sqrt(light)+gloss*shine;
  color+=vec3(.018,.005,.001);
  gl_FragColor=vec4(min(color,.83)+.17*(1.-exp(-max(vec3(0.),color-.83)*5.88)),1.);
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
        float r=.012+.021*float(i);
        vec2 stepUV=ray*max(1.5,r/d*focal)*pixel;
        float a=d-z(uv+stepUV);
        float b=d-z(uv-stepUV);
        float crease=max(0.,slope(a,r)+slope(b,r)-.035);
        ao+=crease*(1.-smoothstep(.08,.65,max(abs(a),abs(b))));
        ray=mat2(.223,.975,-.975,.223)*ray;
      }
      color*=exp(-ao*.096);
      color=(color-.34)*1.05+.34;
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
