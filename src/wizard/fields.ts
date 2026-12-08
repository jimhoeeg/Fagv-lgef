/* Formularfelter: radiogrupper og afkrydsningsgrupper med fieldset/legend. */
import { h, nextId } from './dom';
import * as da from '../i18n/da.json';

export interface Option {
  value: string;
  label: string;
}

export function optionsFrom(map: Record<string, string>, only?: string[]): Option[] {
  const keys = only ?? Object.keys(map);
  return keys.map((k) => ({ value: k, label: map[k] }));
}

interface GroupOpts {
  name: string;
  legend: string;
  help?: string;
  options: Option[];
  value?: string | string[];
  multiple?: boolean;
  optional?: boolean;
  columns?: boolean;
  hideLegend?: boolean;
  onChange: (value: string | string[] | undefined) => void;
}

export function choiceGroup(o: GroupOpts): HTMLFieldSetElement {
  const helpId = o.help ? nextId('help') : undefined;
  const errId = nextId('err');
  const fs = h('fieldset', {
    class: `group${o.columns ? ' group--cols' : ''}`,
    'aria-describedby': [helpId].filter(Boolean).join(' ') || undefined,
    'data-name': o.name,
    'data-err': errId,
  });
  fs.appendChild(
    h('legend', { class: o.hideLegend ? 'sr-only' : undefined }, o.legend, o.optional ? h('span', { class: 'optional' }, ` ${da.nav.optional}`) : null),
  );
  if (o.help) fs.appendChild(h('p', { class: 'help', id: helpId }, o.help));
  fs.appendChild(h('p', { class: 'error', id: errId, hidden: true }));
  const list = h('div', { class: 'options' });
  const groupName = nextId(o.name);
  const current = Array.isArray(o.value) ? o.value : o.value !== undefined ? [o.value] : [];
  for (const opt of o.options) {
    const id = nextId(`${o.name}-${opt.value}`);
    const input = h('input', {
      type: o.multiple ? 'checkbox' : 'radio',
      name: groupName,
      id,
      value: opt.value,
      checked: current.includes(opt.value),
    });
    input.addEventListener('change', () => {
      if (o.multiple) {
        let vals = [...list.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value);
        // «Ingen» og «vil ikke sige» udelukker de andre valg
        const exclusive = ['ingen', 'vil_ikke_sige'];
        if (exclusive.includes(opt.value) && input.checked) {
          vals = [opt.value];
        } else if (input.checked) {
          vals = vals.filter((v) => !exclusive.includes(v));
        }
        list.querySelectorAll<HTMLInputElement>('input').forEach((i) => (i.checked = vals.includes(i.value)));
        o.onChange(vals);
      } else {
        o.onChange(opt.value);
      }
    });
    list.appendChild(h('div', { class: 'option' }, input, h('label', { for: id }, opt.label)));
  }
  fs.appendChild(list);
  return fs;
}

export function showError(fs: HTMLFieldSetElement, message: string | null): void {
  const err = fs.querySelector<HTMLElement>('.error')!;
  const describedby = (fs.getAttribute('aria-describedby') ?? '').split(' ').filter((x) => x && x !== err.id);
  if (message) {
    err.textContent = message;
    err.hidden = false;
    describedby.push(err.id);
    fs.setAttribute('aria-invalid', 'true');
  } else {
    err.textContent = '';
    err.hidden = true;
    fs.removeAttribute('aria-invalid');
  }
  if (describedby.length) fs.setAttribute('aria-describedby', describedby.join(' '));
  else fs.removeAttribute('aria-describedby');
}

export function selectField(o: {
  label: string;
  options: Option[];
  value?: string;
  placeholder?: string;
  onChange: (v: string | undefined) => void;
}): HTMLDivElement {
  const id = nextId('sel');
  const sel = h('select', { id });
  if (o.placeholder) sel.appendChild(h('option', { value: '' }, o.placeholder));
  for (const opt of o.options) sel.appendChild(h('option', { value: opt.value, selected: opt.value === o.value }, opt.label));
  sel.addEventListener('change', () => o.onChange(sel.value || undefined));
  return h('div', { class: 'field' }, h('label', { for: id }, o.label), sel);
}
