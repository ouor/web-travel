/**
 * 툰 셰이더(MToon)의 점 조명을 다시 계산한다.
 * 원래는 등불 빛을 거리에 반비례해 끝없이 더하고 등진 쪽까지 똑같이 밝혀서, 등불 가까이에 서면 온몸이 하얗게 탄다.
 * 여기서는 등불을 보는 쪽만 부드럽게 밝히고, 여러 등불을 합친 밝기가 상한(uLamp)을 넘지 않게 눌러 색을 지킨다.
 * 햇빛과 달빛도 그늘에서는 줄인다. 원래는 그늘에서도 그늘색으로 온전히 더해서, 어두운 방 안에서 캐릭터만 환하다.
 */
const HEAD = /#if \( NUM_POINT_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/;
const LOOP = `#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
  PointLight pointLight; vec3 lampSum = vec3( 0.0 ); float lampTurn;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    pointLight = pointLights[ i ]; getPointLightInfo( pointLight, geometryPosition, directLight );
    lampTurn = smoothstep( -0.45, 0.75, dot( geometryNormal, directLight.direction ) ); lampSum += directLight.color * mix( 0.12, 1.0, lampTurn );
  }
  #pragma unroll_loop_end
  lampSum *= uLamp / sqrt( uLamp * uLamp + dot( lampSum, lampSum ) );
  reflectedLight.directDiffuse += lampSum * BRDF_Lambert( material.diffuseColor ); reflectedLight.directSpecular += lampSum * 0.5;
#endif`;

const SUN = /(getDirectionalLightInfo\( directionalLight[\s\S]*?)(RE_Direct\( directLight, geometryPosition)/;
const SHADE = '0.42'; // 그늘에 남는 햇빛

/** 등불 상한. 한 캐릭터의 모든 재질이 함께 쓴다 */
export const lampCap = { value: 2 };
export function softenLamps(m) {
  if (m.uniforms.uLamp) return; if (!HEAD.test(m.fragmentShader) || !SUN.test(m.fragmentShader)) { console.warn('MToon 조명 코드를 찾지 못했어요'); return; }
  m.uniforms.uLamp = lampCap; m.fragmentShader = `uniform float uLamp;\n${m.fragmentShader.replace(HEAD, () => LOOP).replace(SUN, (_, a, b) => `${a}directLight.color *= mix( ${SHADE}, 1.0, shadow );\n        ${b}`)}`; m.needsUpdate = true;
}
