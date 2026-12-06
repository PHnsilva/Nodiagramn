import { validate as deployment, InputError } from './model.js';
import { validateActivity } from './activity.js';
import { validateUseCase } from './usecase.js';

export function validate(model) {
  if (model?.diagram === undefined) return deployment(model);
  if (model.diagram === 'deployment') {
    const { diagram, ...content } = model;
    deployment(content);
  } else if (model.diagram === 'activity') validateActivity(model);
  else if (model.diagram === 'usecase') validateUseCase(model);
  else throw new InputError('diagram: use deployment, activity ou usecase.');
  return model;
}

export async function render(model) {
  validate(model);
  if (model.diagram === 'activity') return (await import('./uml-render.js')).renderActivity(model);
  if (model.diagram === 'usecase') return (await import('./usecase-render.js')).renderUseCase(model);
  const { diagram, ...content } = model;
  return (await import('./render.js')).render(content);
}
