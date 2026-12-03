// Учебные тексты. Идентификаторы связывают отрубы с геометрией из carcass.ts.
export const parts = [
  {
    id: 'hip',
    number: 1,
    name: 'Тазобедренный отруб',
    region: 'Круп и верхняя часть задней конечности',
    description: 'Ищите круп и массивное бедро в задней части туши. Эта зона располагается сразу за поясницей и над задней голяшкой.',
    color: '#a64c51',
  },
  {
    id: 'loin',
    number: 2,
    name: 'Поясничный отруб',
    region: 'Туловище между рёбрами и крупом',
    description: 'Найдите участок между рёберной частью и крупом. На модели он образует короткий пояс перед тазобедренным отрубом.',
    color: '#a66048',
  },
  {
    id: 'shoulder',
    number: 3,
    name: 'Лопаточно-спинной отруб',
    region: 'Лопатка, рёбра, грудь и основная часть шеи',
    description: 'Проследите большую переднюю зону от лопатки и рёбер до основания шеи. В этот отруб входят грудинка и шея до зареза.',
    color: '#a44743',
  },
  {
    id: 'neck',
    number: 4,
    name: 'Зарез',
    region: 'Край шеи со стороны головы',
    description: 'Ищите короткий крайний участок со стороны головы. Он примыкает к шейной части лопаточно-спинного отруба.',
    color: '#8f4e64',
  },
  {
    id: 'fore',
    number: 5,
    name: 'Предплечье',
    region: 'Нижний участок передней конечности',
    description: 'Спуститесь от лопаточной области к нижней части передней конечности. На общем виде можно выбрать участок с любой стороны туши.',
    color: '#a46b3e',
  },
  {
    id: 'hind',
    number: 6,
    name: 'Задняя голяшка',
    region: 'Нижний участок задней конечности',
    description: 'Найдите узкий участок под массивным бедром задней конечности. На общем виде можно выбрать участок с любой стороны туши.',
    color: '#7e4055',
  },
] as const;

export type Part = (typeof parts)[number];
export type PartId = Part['id'];

export const partsById = Object.fromEntries(parts.map(part => [part.id, part])) as Record<PartId, Part>;

export const questions: ReadonlyArray<{ answer: PartId }> = [
  { answer: 'hip' },
  { answer: 'loin' },
  { answer: 'shoulder' },
  { answer: 'neck' },
  { answer: 'fore' },
  { answer: 'hind' },
];

export function shuffle<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const otherIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[otherIndex]] = [result[otherIndex], result[index]];
  }
  return result;
}
