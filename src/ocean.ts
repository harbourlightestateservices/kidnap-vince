import * as T from 'three'
import type { Daylight } from './sky'
import { harbour } from './ambience-harbour'

// The open harbour is below the gameplay water used by the fishing charter.
// Sample the same distant coastline as the sky and distort the reflection in
// world space. No second camera, render target or depth copy is required.
export function harbourSea(scene: T.Scene, light: Daylight, terrain: T.Texture) {
  const ships = harbour(scene, light)
  const uniforms = {
    ferry: { value: ships.ferry },
    yacht: { value: ships.sail },
    terrain: { value: terrain },
    clock: { value: 0 },
    sun: { value: light.sun },
    moon: { value: light.moon },
    horizon: { value: light.horizon },
    gold: { value: 0 },
    night: { value: 0 },
    lamps: { value: 0 },
    winter: { value: 0 },
  }
  const surface = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 sea;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        sea=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 sea;
      uniform sampler2D terrain;
      uniform vec3 ferry,yacht;
      uniform vec3 sun,moon,horizon;
      uniform float clock,gold,night,lamps,winter;
      float wake(vec3 hull,float hullLength,float wave){
        vec2 delta=sea.xz-hull.xy;
        float aft=-sign(hull.z)*delta.x;
        float dist=abs(delta.y)-hullLength*.344-.194*aft;
        float foam=1.-smoothstep(.179,1.273,abs(dist+.29*wave));
        return foam*smoothstep(.016,hullLength*.391,aft)*(1.-smoothstep(hullLength,4.*hullLength,aft))*abs(hull.z);
      }
      void main(){
        vec3 delta=sea-cameraPosition;
        float distanceToEye=length(delta);
        vec3 v=delta/distanceToEye;
        vec2 direction=normalize(delta.xz);
        float t=clock;
        vec2 q=sea.xz;
        float swell=sin(q.y*.86+q.x*.352+t*.868);
        float flux=sin(q.y*2.56+q.x*.763+swell*1.27-t*1.492);
        float ripple=cos(q.y*4.39-q.x*1.19+t*1.295+flux);
        float chop=sin(q.y*8.27+q.x*2.32+t*2.115+.78*ripple);
        float fade=1.-smoothstep(24.,114.,distanceToEye);
        float height=.397*swell+.41*flux+.217*ripple+fade*.183*chop;
        float slope=abs(v.y);
        float fresnel=1.-smoothstep(.004,.414,slope);
        vec3 turquoise=mix(vec3(.018,.277,.284),vec3(.046,.235,.272),winter);
        vec3 blue=mix(turquoise,vec3(.009,.119,.217),smoothstep(6.,67.,distanceToEye));
        blue*=1.+.219*height;
        blue=mix(blue,vec3(.079,.095,.165)*(.984+.23*height),gold*.72);
        blue=mix(blue,vec3(.005,.025,.062)*(.989+.22*height),night);
        vec3 result=mix(blue,horizon,(.077+.022*height+.177*fresnel)*fresnel);

        float az=atan(direction.y,-direction.x)*.15915494;
        float lane=az+.0043*height+.0025*flux;
        float y=max(.011,2.68*slope+.044*height+.031*flux);
        vec3 shore=texture2D(terrain,vec2(lane,y)).rgb;
        float coast=fresnel*smoothstep(.099,.884,shore.r);
        vec3 mirror=mix(vec3(.032,.137,.232),vec3(.008,.022,.056),night);
        result=mix(result,mirror,.535*coast);
        float glimmer=texture2D(terrain,vec2(lane,.022)).b;
        result+=vec3(1.,.564,.241)*(shore.b*.386+glimmer*.24)*lamps*fresnel;

        vec2 lightDir=normalize(mix(sun.xz,moon.xz,night));
        float along=dot(direction,lightDir);
        float streak=max(0.,1.-along);
        float beam=exp(-streak*26.);
        float narrow=exp(-streak*96.);
        float sunUp=1.-smoothstep(.033,.819,sun.y);
        float flecks=smoothstep(.617,.931,height+.106*chop)*fade;
        float glints=smoothstep(.11,.782,height+.192*chop);
        vec3 reflectColor=mix(vec3(.793,.939,1.),vec3(1.,.481,.084),gold);
        reflectColor=mix(reflectColor,vec3(.58,.824,1.),night);
        float trail=(beam*.159+narrow*.299)*(.259+.741*fresnel);
        float wave=glints*(.232*beam+.76*narrow);
        float strength=mix(.191+.66*sunUp,.524,night);
        result+=reflectColor*(trail+wave)*strength;
        result+=vec3(.191,.351,.33)*flecks*(1.-.913*night)*(1.-.402*gold);
        if(q.y>24.&&q.y<76.){
          float trails=wake(ferry,5.72,ripple)+wake(yacht,3.71,ripple);
          result+=vec3(.372,.621,.604)*trails*(1.-night*.81);
        }
        vec3 farSea=mix(vec3(.099,.326,.406),vec3(.012,.042,.083),night);
        farSea=mix(farSea,vec3(.356,.202,.199),gold*.712);
        result=mix(result,farSea,smoothstep(102.,164.,distanceToEye));
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`,
  })
  const sea = new T.Mesh(new T.PlaneGeometry(392, 392).rotateX(-Math.PI * 0.5), surface)
  sea.position.y = -0.641
  sea.renderOrder = 88
  scene.add(sea)
  return (
    camera: T.Camera,
    season: number,
    ms: number,
    exterior: boolean,
    ambient: boolean,
    low: boolean,
  ) => {
    ships.update(camera.position, ms * 0.001, ambient, low)
    sea.visible = exterior && camera.position.z > -200
    if (!sea.visible) return
    sea.position.x = camera.position.x
    sea.position.z = camera.position.z
    uniforms.clock.value = ms * 0.001
    uniforms.winter.value = season === 2 ? 1 : 0
    uniforms.night.value = light.night
    uniforms.lamps.value = light.lamps
    uniforms.gold.value = light.gold
  }
}
