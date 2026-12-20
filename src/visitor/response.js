// Dielectrics only. The input ORM uses nearly the same response for skin,
// hair and cloth. Classify them from the measurements on the colour map,
// then use the actual directions of the reflected eye and each luminaire.
export const response = `
  struct Finish {
    vec3 diffuse, view;
    float alpha2, f0, masking, skin, hair;
  };
  Finish material;

  Finish finish(Surface s,vec3 n,vec3 view) {
    // Perceptual roughness. The canvas trainer and the smooth dark shoe
    // have quite different highlights at a low viewing angle.
    float roughness = mix(.81,.88,s.trousers);
    roughness = mix(roughness,mix(.665,.437,blouse),s.shoe);
    roughness = mix(roughness,.507,s.hair);
    roughness = mix(roughness,.562,s.skin);
    roughness = mix(roughness,.362,s.rim);
    float f0 = mix(.009,.004,s.trousers);
    f0 = mix(f0,mix(.016,.031,blouse),s.shoe);
    f0 = mix(f0,.017+.013*s.strand,s.hair);
    f0 = mix(f0,.026,s.skin);
    f0 = mix(f0,.032,s.rim);
    float alpha = roughness*roughness;
    float nv = clamp(dot(n,view),.001,1.);
    float masking = mix(nv,1.,.5*alpha);
    return Finish(s.albedo*(1.-f0),view,alpha*alpha,f0,masking,s.skin,s.hair);
  }

  vec3 responseToLamp(vec3 n,vec3 l,float lit,float width) {
    // GGX with the central lobe broadened by the angular radius of
    // the emitter. Powers are relative to diffuse white (pi cancels).
    vec3 h = normalize(material.view+l);
    float nl = clamp(dot(n,l),0.,1.);
    float nh = clamp(dot(n,h),0.,1.);
    float vh = clamp(dot(material.view,h),0.,1.);
    float a2 = min(1.,material.alpha2+.19*width*width);
    float radial = 1.-nh*nh;
    // Broaden highlights across locks, leaving a narrower response in
    // the direction along the hair. Ease back to isotropic at the crown.
    float fibre = h.y-nh*n.y;
    radial += material.hair*(1.17*fibre*fibre-.43*radial*(1.-n.y*n.y));
    float d = radial*(1.-a2)+a2;
    float distribution = a2/(d*d);
    float grazing = 1.-vh;
    float squared = grazing*grazing;
    float fresnel = mix(material.f0,.55,squared*squared*grazing);
    float visible = nl/(4.*material.masking*mix(nl,1.,.5*sqrt(a2)));
    float reflected = distribution*fresnel*visible;
    // Small wrap at the terminator on skin.
    vec3 diffuse = material.diffuse*mix(lit,1.,.041*material.skin);
    return diffuse+reflected;
  }
`;
