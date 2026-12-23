import * as T from 'three'
import type { PersonalStyle } from '../shared/style'
import { swatches } from './stylist-colors'

// Both cameras use the same cylindrical stencil in rest space. The angular
// patterns repeat across the seam and stay on the arm as the elbow bends.
export const inkShader = `
  uniform int inkCode;
  uniform vec3 inkColor;
  float inkEdge(float v) {
    float feather = max(.003, .56*fwidth(v));
    return smoothstep(-feather, feather, v);
  }
  vec3 tattoo(vec3 colour, vec3 arm) {
    float y = arm.y;
    float a = atan(arm.x, arm.z+.00001);
    float d = .079-abs(y-.31);
    if (inkCode==1) {
      d = max(d, .031-abs(y-.493));
      d = max(d, .012-abs(y-.58));
    } else if (inkCode==2) {
      float wave = .084*sin(3.*a)+.023*sin(6.*a+.7);
      d = max(.047-abs(y-.41-wave), .022-abs(y-.544-wave));
      d = max(d, .043-length(vec2(.233*sin(a),y-.767)));
      d = max(d, .014-abs(y-.204));
    } else if (inkCode==3) {
      vec2 p = abs(vec2(.234*sin(a), y-.544));
      float compass = min(p.x,p.y)+.229*max(p.x,p.y);
      d = max(.012-abs(length(p)-.145), .053-compass);
      d = min(d,length(p)-.032);
      d = max(d,.017-abs(abs(y-.544)-.291));
    } else {
      float weave = .124*sin(5.*a);
      float top = abs(y-.468-weave);
      float low = abs(y-.468+weave);
      d = max(.036-top, min(.036-low,top-.062));
      d = max(d,.019-abs(abs(y-.468)-.216));
    }
    return mix(colour,inkColor,.91*inkEdge(d));
  }
`

export function inkUniforms() {
  return { inkCode: { value: 0 }, inkColor: { value: new T.Color() } }
}

export function setInk(uniforms: ReturnType<typeof inkUniforms>, style: PersonalStyle) {
  uniforms.inkCode.value = style.tattoo
  uniforms.inkColor.value.setHex(swatches.ink[style.ink])
}

// Palm, fingers and forearms share a material. Only the forearms extend
// past .1 along their local Y axis. Leave uncustomized materials alone.
export function handInk(material: T.MeshStandardMaterial) {
  let uniforms: ReturnType<typeof inkUniforms> | undefined
  return (style: PersonalStyle) => {
    if (!uniforms && !style.tattoo) return
    if (!uniforms) {
      uniforms = inkUniforms()
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = 'varying vec3 armPoint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\narmPoint=position;',
        )
        shader.fragmentShader = inkShader + 'varying vec3 armPoint;\n' + shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nif(inkCode>0 && armPoint.y>.1) diffuseColor.rgb=tattoo(diffuseColor.rgb,armPoint);',
        )
      }
      material.needsUpdate = true
    }
    setInk(uniforms, style)
  }
}
