import { compileProgram } from './scene.js';

// Perspective projection preserves the original brushwork at the entrance
// while allowing the camera to move independently of the drawing's viewpoint.
const vertex = `
attribute vec3 position;
attribute vec2 source;
uniform vec3 eye;
uniform vec2 scale, offset;
varying vec2 uv;
void main() {
  vec3 p=position-eye;
  gl_Position=vec4(p.xy*scale+offset*p.z,1.004*p.z-.08016,p.z);
  uv=source;
}`;

const fragment = `
precision highp float;
uniform sampler2D illustration;
uniform int layer;
uniform vec3 light;
varying vec2 uv;
void main() {
  if(layer==1) {
    vec2 foot=2.*uv-1.;
    gl_FragColor=vec4(.16,.058,.046,.71*exp(-3.9*dot(foot,foot)));
  } else if(layer==2) {
    vec4 ink=texture2D(illustration,uv);
    vec3 tone=mix(vec3(1.),light,.3+.65*uv.y);
    gl_FragColor=vec4(ink.rgb*tone+vec3(.012,.004,.001),ink.a);
  } else {
    gl_FragColor=texture2D(illustration,uv);
  }
}`;

export function inkRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
  if (!gl) throw Error('WebGL を有効にして、もう一度開いてください。');
  const program=compileProgram(gl,vertex,fragment);
  const wall=gl.createBuffer(), cutouts=gl.createBuffer();
  const uniforms={};
  for(const name of ['eye','scale','offset','layer','light'])
    uniforms[name]=gl.getUniformLocation(program,name);
  const attributes=['position','source'].map(name=>gl.getAttribLocation(program,name));
  function select(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    attributes.forEach((location,i)=>{
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,i===1?2:3,gl.FLOAT,false,20,i*12);
    });
  }
  const textures=new Map();
  function bind(image) {
    if(!textures.has(image)) {
      const tex=gl.createTexture();
      textures.set(image,tex);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    } else gl.bindTexture(gl.TEXTURE_2D,textures.get(image));
  }
  function load(scene,shop) {
    gl.useProgram(program);
    for(const tex of textures.values()) gl.deleteTexture(tex);
    textures.clear();
    gl.uniform3fv(uniforms.light,shop==='peppermint'?[1,.94,.92]:[1,.81,.67]);
    select(wall);
    gl.bufferData(gl.ARRAY_BUFFER,scene.data,gl.STATIC_DRAW);
  }
  function draw(scene,camera,art,actors) {
    gl.useProgram(program);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform3fv(uniforms.eye,camera.eye);
    gl.uniform2fv(uniforms.offset,camera.offset);
    gl.uniform2fv(uniforms.scale,camera.scale);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    select(wall);
    bind(art);
    gl.uniform1i(uniforms.layer,0);
    gl.drawArrays(gl.TRIANGLES,0,scene.data.length/5);
    if(!actors.length) return;
    gl.disable(gl.DEPTH_TEST);
    const data=[];
    function rect(x,y,z,w,h,top=0,bottom=1) {
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])
        data.push(x+u*w,y+(1-v)*h,z,u,v?bottom:top);
    }
    actors.sort((a,b)=>b.z-a.z);
    // Shadows under each shoe follow the hand-drawn stance, including a raised heel.
    for(const {x,z,h,stance} of actors) {
      rect(x-.59,-.09,z,1.18,.25);
      const [left,right,heel]=stance;
      rect(x+left-.18,heel*h-.036,z,.36,.072);
      rect(x+right-.15,-.033,z,.30,.066);
    }
    for(const {x,z,w,h,top,bottom,center} of actors)
      rect(x-center*w,0,z,w,h,top,bottom);
    select(cutouts);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(uniforms.layer,1);
    gl.drawArrays(gl.TRIANGLES,0,actors.length*18);
    gl.uniform1i(uniforms.layer,2);
    actors.forEach(({image},i)=>{
      bind(image);
      gl.drawArrays(gl.TRIANGLES,actors.length*18+i*6,6);
    });
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }
  return {load,draw};
}
