import { blocks } from './blocks.js';
import { street } from './street.js';
import { trees } from './trees.js';
import { skyline } from './skyline.js';

export function district(parent,lights) {
  street(parent);
  const cycle=blocks(parent,lights);
  skyline(parent);
  const wind=trees(parent);
  return t=>{wind(t);cycle(t);};
}