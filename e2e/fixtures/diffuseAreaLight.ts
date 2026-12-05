/** The identity-matrix LTC lobe is rotationally invariant. Evaluate its edge
 * integral in view space, without building a view-dependent tangent frame.
 * Three uses a reflected frame (T2 = -cross(N, T1)), hence the minus sign. */
const diffuseLtc = `
vec3 LTC_EvaluateDiffuse( const in vec3 N, const in vec3 P, const in vec3 rectCoords[ 4 ] ) {
  vec3 lightNormal = cross(rectCoords[1] - rectCoords[0], rectCoords[3] - rectCoords[0]);
  if (dot(lightNormal, P - rectCoords[0]) < 0.0) return vec3(0.0);
  vec3 c0 = normalize(rectCoords[0] - P);
  vec3 c1 = normalize(rectCoords[1] - P);
  vec3 c2 = normalize(rectCoords[2] - P);
  vec3 c3 = normalize(rectCoords[3] - P);
  vec3 f = vec3(0.0);
  f += LTC_EdgeVectorFormFactor(c0, c1);
  f += LTC_EdgeVectorFormFactor(c1, c2);
  f += LTC_EdgeVectorFormFactor(c2, c3);
  f += LTC_EdgeVectorFormFactor(c3, c0);
  float l = length(f);
  return vec3(max((l * l - dot(N, f)) / (l + 1.0), 0.0));
}
`

export function specializeDiffuseAreaLight(source: string) {
  const call =
    'LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords )'
  const anchor = 'vec3 LTC_Evaluate('
  if (source.split(call).length !== 2 || !source.includes(anchor))
    throw new Error('Three diffuse LTC shader contract changed')
  return source
    .replace(anchor, diffuseLtc + '\n' + anchor)
    .replace(call, 'LTC_EvaluateDiffuse( normal, position, rectCoords )')
}
