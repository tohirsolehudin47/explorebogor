// Linear HDR scene, depth-aware optics, atmospheric perspective and an ink pass.
function comicPass(renderer){
 const v=new T.Vector2(),hdr=renderer.extensions.has('EXT_color_buffer_float')&&renderer.capabilities.isWebGL2;
 const tex=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:renderer.capabilities.isWebGL2?2:0});
 tex.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const mirror=new T.WebGLRenderTarget(480,270),refcam=new T.PerspectiveCamera(),dir=new T.Vector3();
 const pass=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const U={picture:{value:tex.texture},depthMap:{value:tex.depthTexture},pixel:{value:new T.Vector2()},
 clip:{value:new T.Vector2()},motion:{value:0},focusDist:{value:5},rich:{value:0},wet:{value:0},
 lightDir:{value:new T.Vector3()},fogColor:{value:new T.Color()},seconds:{value:0},day:{value:1}};
 const ink=new T.ShaderMaterial({
  uniforms:U,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  varying vec2 vUv;
  uniform sampler2D picture,depthMap;
  uniform vec2 pixel,clip;
  uniform vec3 fogColor,lightDir;
  uniform float focusDist,motion,rich,seconds,day,wet;
  // AgX from Three.js r180, MIT. See lib/Three-LICENSE.txt.
// Matrices for rec 2020 <> rec 709 color space conversion
// matrix provided in row-major order so it has been transposed
// https://www.itu.int/pub/R-REP-BT.2407-2017
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);

const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);

// https://iolite-engine.com/blog_posts/minimal_agx_implementation
// Mean error^2: 3.6705141e-06
vec3 agxDefaultContrastApprox( vec3 x ) {

	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;

	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;

}

// AgX Tone Mapping implementation based on Filament, which in turn is based
// on Blender's implementation using rec 2020 primaries
// https://github.com/google/filament/pull/7236
// Inputs and outputs are encoded as Linear-sRGB.

vec3 AgXToneMapping( vec3 color ) {

	// AgX constants
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);

	// explicit AgXOutsetMatrix generated from Filaments AgXOutsetMatrixInv
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);

	// LOG2_MIN      = -10.0
	// LOG2_MAX      =  +6.5
	// MIDDLE_GRAY   =  0.18
	const float AgxMinEv = - 12.47393;  // log2( pow( 2, LOG2_MIN ) * MIDDLE_GRAY )
	const float AgxMaxEv = 4.026069;    // log2( pow( 2, LOG2_MAX ) * MIDDLE_GRAY )

	color *= 1.34;

	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;

	color = AgXInsetMatrix * color;

	// Log2 encoding
	color = max( color, 1e-10 ); // avoid 0 or negative numbers for log2
	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );

	color = clamp( color, 0.0, 1.0 );

	// Apply sigmoid
	color = agxDefaultContrastApprox( color );

	// Apply AgX look
	// v = agxLook(v, look);

	color = AgXOutsetMatrix * color;

	// Linearize
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );

	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;

	// Gamut mapping. Simple clamp for now.
	color = clamp( color, 0.0, 1.0 );

	return color;

}


  float value(vec2 duv){return dot(texture2D(picture,vUv+duv).rgb,vec3(.25,.62,.13));}
  float rangeAt(vec2 uv){return clip.x*clip.y/(clip.y-texture2D(depthMap,uv).x*(clip.y-clip.x));}
  void main(){
   vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y),delta=vUv-.5;
   vec3 col=texture2D(picture,vUv).rgb;
   float dist=rangeAt(vUv),edge=length(vec2(value(x)-value(-x),value(y)-value(-y)));
   float radial=smoothstep(.17,.66,length(delta));
   if(motion>.002&&radial>.02){
    vec2 stepUv=delta*radial*motion*.006;
    for(int i=1;i<=4;i++)col+=texture2D(picture,vUv-stepUv*float(i)).rgb;
    col*=.2;
   }
   if(rich>.5){
    // Thin lens: focal length, aperture and sensor height in metres.
    float f=.045,aperture=f/2.,focus=max(.5,focusDist);
    float coc=clamp(abs(dist-focus)*aperture*f/(max(dist,.18)*(focus-f))/.024/pixel.y,0.,3.3);
    vec3 blurred=col,indirect=vec3(0.);float count=1.,occlusion=0.;
    for(int i=0;i<8;i++){
     float a=float(i)*2.399963;
     vec2 axis=vec2(cos(a),sin(a)),q=vUv+axis*pixel*coc*sqrt((float(i)+.5)/8.);
     float d=rangeAt(q),weight=smoothstep(.1,.6,d/max(.001,dist));
     blurred+=texture2D(picture,q).rgb*weight;count+=weight;
     vec2 uv=vUv+axis*pixel*(6.+float(i)*2.);
     float dz=dist-rangeAt(uv),contact=(1.-smoothstep(.07,1.7,abs(dz)))*smoothstep(.012,.125,dz);
     occlusion+=contact;
     indirect+=texture2D(picture,uv).rgb*contact;
    }
    col=mix(col,blurred/count,smoothstep(.52,1.75,coc));
    col=col*(1.-occlusion*.022)+indirect*.023*min(col+vec3(.15),vec3(1.));
    edge*=1.-.56*smoothstep(.9,2.5,coc);
    // Integrate haze along the camera ray through a height-varying density field.
    vec3 ray=normalize(vec3(delta.x*pixel.y/pixel.x,delta.y,-.89));
    float ds=min(dist,155.)/10.,tr=1.,scatter=0.,mu=max(0.,dot(ray,normalize(lightDir)));
    for(int j=0;j<10;j++){
     vec3 p=ray*((float(j)+.5)*ds);
     float layer=.8+.2*sin(.17*p.x+.08*seconds)*sin(.19*p.z-.066*seconds);
     float density=layer*exp(-max(-2.,p.y)*.042)*(.00048+.00081*wet);
     float stepT=exp(-ds*density);scatter+=(1.-stepT)*tr;tr*=stepT;
    }
    col=col*tr+scatter*(fogColor+day*vec3(1.,.76,.42)*pow(mu,14.)*1.3);
   }
   float lum=dot(col,vec3(.25,.62,.13));
   float bands=floor(lum*13.+.5)/13.;
   col=mix(vec3(lum),col,1.23);
   col*=mix(1.,(bands+.085)/(lum+.085),.4);
   col=mix(col,vec3(.011,.028,.046),smoothstep(.17,.64,edge)*.6);
   col=AgXToneMapping(max(vec3(.000001),col));
   col=mix(vec3(dot(col,vec3(.25,.62,.13))),col,1.23);
   gl_FragColor=vec4(max(col,vec3(0.)),1.);
   #include <colorspace_fragment>
  }`
 });
 pass.add(new T.Mesh(new T.PlaneGeometry(2,2),ink));
 return (scene,cam,level)=>{
  B.uB.useMirror.value=0;
  if(!level||!renderer.capabilities.isWebGL2){renderer.render(scene,cam);return}
  renderer.getDrawingBufferSize(v);
  if(v.x!==tex.width||v.y!==tex.height){tex.setSize(v.x,v.y);U.pixel.value.set(1/v.x,1/v.y)}
  U.clip.value.set(cam.near,cam.far);
  U.motion.value=Math.min(1,abs(hero.v)/35);
  U.focusDist.value=camMode===1?15:Math.max(2,cam.position.distanceTo(person.position));
  U.rich.value=level===2?1:0;U.seconds.value=clockTime;U.day.value=1-sky.u.night.value;U.wet.value=+rain;
  U.lightDir.value.copy(sky.u.sun.value).transformDirection(cam.matrixWorldInverse);U.fogColor.value.copy(scene.fog.color);
  if(level===2&&rain&&Explore.aircraft===null&&camMode!==2){
   // Reflect the eye, forward and up vectors about the local road plane.
   const plane=hero.y-lift+.02;
   refcam.copy(cam);refcam.position.y=2*plane-cam.position.y;
   cam.getWorldDirection(dir);dir.y*=-1;
   refcam.up.set(0,-1,0);refcam.lookAt(dir.add(refcam.position));refcam.updateMatrixWorld();
   const ground=B.road.visible,land=B.ground.visible;
   B.road.visible=B.ground.visible=false;
   renderer.setRenderTarget(mirror);renderer.render(scene,refcam);
   B.road.visible=ground;B.ground.visible=land;
   B.uB.planeImage.value=mirror.texture;B.uB.useMirror.value=1;
   B.uB.viewport.value.copy(v)
  }
  renderer.setRenderTarget(tex);renderer.render(scene,cam);renderer.setRenderTarget(null);renderer.render(pass,screen)
 }
}
