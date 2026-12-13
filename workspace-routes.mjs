export const printingPath = '/miniapp/workbench/';
export const teachingPath = '/miniapp/workbench-next/';
export const resourcesPath = teachingPath + 'resources.html';

const resourceRoutes = new Set([
  'module-library', 'material-library', 'material-edition', 'question-bank',
  'handout-library', 'central-research', 'handout-intake',
]);
const reviewRoutes = new Set(['book', 'book-pages', 'handout', 'course', 'course-materials', 'preview']);
export const intakeRoutes = new Set(['book', 'book-pages', 'handout']);

export function isTeachingResource(name, params) {
  return resourceRoutes.has(name) || (params.central === '1' && reviewRoutes.has(name))
    || (params.from === 'intake' && intakeRoutes.has(name));
}
