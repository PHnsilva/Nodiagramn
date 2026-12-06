import { validate as deployment, InputError } from './model.js';
import { validateActivity } from './activity.js';

export function validate(model) {
  if (model?.diagram === undefined) return deployment(model);
  if (model.diagram === 'deployment') {
    const { diagram, ...content } = model;
    deployment(content);
  } else if (model.diagram === 'activity') validateActivity(model);
  else throw new InputError('diagram: use deployment ou activity.');
  return model;
}

export async function render(model) {
  validate(model);
  if (model.diagram === 'activity') return (await import('./uml-render.js')).renderActivity(model);
  const { diagram, ...content } = model;
  return (await import('./render.js')).render(content);
}
