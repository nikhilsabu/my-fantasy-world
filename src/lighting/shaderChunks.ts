import * as THREE from 'three';

/**
 * Two changes to Three.js's own shader parts, shared by every material in the game.
 *
 * Haze: humid air that takes the colour of the horizon and glows toward the sun, as
 * the sky does. It is mixed in before tone mapping, so distant ground and sky meet.
 * Grade: ACES, then slightly warmer highlights, cooler shade and calmer colour.
 */
export const GRADE = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) );
  c = mix( vec3( l ), c, .93 ); c *= mix( vec3( .985, 1., 1.03 ), vec3( 1.02, 1., .97 ), smoothstep( .04, .62, l ) );
  c = mix( c, c * c * ( 3. - 2. * c ), .1 );
  return clamp( c + .012 * ( 1. - l ) * ( 1. - l ), 0., 1. );
}`;

let done = false;
export function installShaderChunks(): void {
  if (done) return; done = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>, view = 'varying vec3 vFogView;';
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment!.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE);
  C.fog_pars_vertex = `#ifdef USE_FOG\n${view}\n#endif\n`;
  C.fog_vertex = '#ifdef USE_FOG\nvFogView = mvPosition.xyz;\n#endif\n';
  C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; ${view} uniform float fogDensity;\n#endif\n`;
  C.tonemapping_fragment = /* glsl */ `#ifdef USE_FOG
  { float D = length( vFogView ), q = fogDensity * D; vec3 hz = fogColor;
  #if ( defined( STANDARD ) || defined( LAMBERT ) ) && NUM_DIR_LIGHTS > 0
    vec3 sc = directionalLights[ 0 ].color; float sm = max( sc.r, max( sc.g, sc.b ) ), s = max( dot( vFogView / D, directionalLights[ 0 ].direction ), 0. );
    hz += sc / max( sm, .01 ) * smoothstep( .1, 2.5, sm ) * ( pow( s, 7. ) * .13 + pow( s, 48. ) * .2 );
  #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, hz, 1. - exp( - q * q - q * .16 ) ); }
#endif
${C.tonemapping_fragment}`;
  C.fog_fragment = '';
}
