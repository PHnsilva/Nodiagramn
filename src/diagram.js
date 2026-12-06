import { validate as deployment, InputError } from './model.js';
import { validateActivity } from './activity.js';
import { validateUseCase } from './usecase.js';
import { prepareView } from './purpose.js';

function validateNotation(model) {
  if (model?.diagram === undefined) return deployment(model);
  if (model.diagram === 'deployment') {
    const { diagram, ...content } = model;
    deployment(content);
  } else if (model.diagram === 'activity') validateActivity(model);
  else if (model.diagram === 'usecase') validateUseCase(model);
  else throw new InputError('diagram: use deployment, activity ou usecase.');
  return model;
}

export function resolveView(model, options) {
  // Validate the original content even when a selected view removes its groups.
  if (model && typeof model === 'object' && !Array.isArray(model)) {
    const { view, groupingOptions, ...content } = model;
    validateNotation(content);
  } else validateNotation(model);
  const prepared = prepareView(model, options);
  for (const alternative of prepared.alternatives) validateNotation(alternative);
  validateNotation(prepared.model);
  return prepared;
}

export function validate(model, options) {
  resolveView(model, options);
  return model;
}

export async function render(model, options) {
  const prepared = resolveView(model, options);
  const selected = prepared.model;
  let result;
  if (selected.diagram === 'activity') result = await (await import('./uml-render.js')).renderActivity(selected);
  else if (selected.diagram === 'usecase') result = await (await import('./usecase-render.js')).renderUseCase(selected);
  else {
    const { diagram, ...content } = selected;
    result = await (await import('./render.js')).render(content);
  }
  return { ...result, warnings: [...prepared.warnings, ...(result.warnings ?? [])], selection: prepared.selection };
}
