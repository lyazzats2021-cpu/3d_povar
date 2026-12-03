import { parts } from './content';
import type { PartId } from './content';

const silhouettes: Record<PartId, { path: string; label: [number, number] }> = {
  neck: { path: 'M43 84 Q57 83 83 100 L90 137 Q61 129 43 114Z', label: [61, 70] },
  shoulder: { path: 'M83 100 Q125 73 164 72 Q229 67 293 86 L300 161 Q249 192 195 183 Q178 186 176 213 L140 212 Q132 187 133 166 Q104 160 90 137Z', label: [177, 86] },
  loin: { path: 'M293 86 Q329 95 364 84 L369 166 Q330 154 300 161Z', label: [333, 67] },
  hip: { path: 'M364 84 Q409 62 459 81 Q502 95 484 150 Q469 190 436 217 L397 211 Q400 185 382 173 L369 166Z', label: [430, 105] },
  fore: { path: 'M140 212 L176 213 Q168 235 179 259 L159 265 Q141 239 140 212Z', label: [124, 250] },
  hind: { path: 'M397 211 L436 217 Q435 231 462 260 L448 273 Q414 252 397 211Z', label: [403, 264] },
};

export function createFallback(element: HTMLElement, onPick: (id: PartId) => void) {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 530 320');
  svg.setAttribute('aria-hidden', 'true');
  const nodes = parts.map(part => {
    const group = document.createElementNS(svgNamespace, 'g');
    const outline = document.createElementNS(svgNamespace, 'path');
    const text = document.createElementNS(svgNamespace, 'text');
    const { path, label: [x, y] } = silhouettes[part.id];
    outline.setAttribute('d', path);
    outline.setAttribute('fill', part.color);
    outline.addEventListener('click', () => onPick(part.id));
    text.setAttribute('x', String(x));
    text.setAttribute('y', String(y));
    text.textContent = String(part.number);
    group.append(outline, text);
    svg.append(group);
    return { id: part.id, group, outline, text };
  });
  const instruction = document.createElement('p');
  instruction.textContent = 'WebGL недоступен. Используйте схему или список.';
  element.append(svg, instruction);
  return {
    update(selected: PartId | null, isolated: PartId | null, showLabels: boolean) {
      for (const { id, group, outline, text } of nodes) {
        group.style.display = isolated && isolated !== id ? 'none' : '';
        outline.classList.toggle('selected', id === selected);
        text.style.display = showLabels ? '' : 'none';
        text.textContent = parts.find(part => part.id === id)!.name;
      }
    },
  };
}
