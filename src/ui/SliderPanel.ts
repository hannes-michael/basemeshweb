import { SLIDER_CONFIG, type SliderConfig, type SliderGroup } from '../state/sliderConfig.js';
import type { ProportionState } from '../state/ProportionState.js';
import { SliderRangeStore } from '../state/SliderRangeStore.js';

export class SliderPanel {
  private readonly state: ProportionState;
  private readonly rangeStore: SliderRangeStore;
  private readonly inputs = new Map<string, HTMLInputElement>();
  private readonly badges = new Map<string, HTMLSpanElement>();
  private readonly minLabels = new Map<string, HTMLSpanElement>();
  private readonly maxLabels = new Map<string, HTMLSpanElement>();
  private readonly format = (v: number) => v.toFixed(2);

  constructor(state: ProportionState, rangeStore: SliderRangeStore) {
    this.state = state;
    this.rangeStore = rangeStore;
  }

  mount(root: HTMLElement): void {
    const byGroup = new Map<string, { basic: SliderConfig[]; advanced: SliderConfig[] }>();
    for (const s of SLIDER_CONFIG) {
      let bucket = byGroup.get(s.group);
      if (!bucket) {
        bucket = { basic: [], advanced: [] };
        byGroup.set(s.group, bucket);
      }
      if (s.advanced) bucket.advanced.push(s);
      else bucket.basic.push(s);
    }
    root.innerHTML = '';
    const groupOrder: SliderGroup[] = ['body', 'arm', 'leg', 'head', 'torso'];
    const groups = groupOrder.filter((g) => byGroup.has(g));
    for (const group of groups.length ? groups : byGroup.keys()) {
      const { basic, advanced } = byGroup.get(group)!;
      const section = document.createElement('div');
      section.className = 'sidebar-section';
      section.dataset.group = group;

      const heading = document.createElement('h3');
      heading.textContent = group.charAt(0).toUpperCase() + group.slice(1);
      section.appendChild(heading);

      const basicContainer = document.createElement('div');
      basicContainer.className = 'sliders';
      basicContainer.dataset.group = group;
      for (const cfg of basic) basicContainer.appendChild(this.buildSlider(cfg));
      section.appendChild(basicContainer);

      if (advanced.length > 0) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'advanced-toggle';
        toggle.textContent = 'Advanced';
        toggle.setAttribute('aria-expanded', 'false');
        const advContainer = document.createElement('div');
        advContainer.className = 'sliders sliders-advanced';
        advContainer.dataset.group = group;
        advContainer.hidden = true;
        for (const cfg of advanced) advContainer.appendChild(this.buildSlider(cfg));

        toggle.addEventListener('click', () => {
          const open = !advContainer.hidden;
          advContainer.hidden = open;
          toggle.setAttribute('aria-expanded', String(!open));
          toggle.classList.toggle('open', !open);
        });
        section.appendChild(toggle);
        section.appendChild(advContainer);
      }

      root.appendChild(section);
    }

    this.state.subscribe((values) => this.syncFromState(values));
    this.rangeStore.subscribe(() => this.syncAllRanges());
  }

  private buildSlider(cfg: SliderConfig): HTMLElement {
    const row = document.createElement('div');
    row.className = 'slider-row';
    row.title = cfg.description;

    const label = document.createElement('label');
    label.className = 'slider-label';
    label.textContent = cfg.label;
    label.htmlFor = `slider-${cfg.key}`;

    const badge = document.createElement('span');
    badge.className = 'slider-value';
    badge.textContent = this.format(cfg.default);
    this.badges.set(cfg.key, badge);

    const header = document.createElement('div');
    header.className = 'slider-header';
    header.appendChild(label);
    header.appendChild(badge);

    const input = document.createElement('input');
    input.id = `slider-${cfg.key}`;
    input.type = 'range';
    const range = this.rangeStore.getEffectiveRange(cfg.key) ?? { min: cfg.min, max: cfg.max };
    input.min = String(range.min);
    input.max = String(range.max);
    input.step = String(cfg.step);
    input.value = String(cfg.default);
    input.setAttribute('aria-label', cfg.label);

    const minLabel = this.makeEditableLabel(cfg.key, 'min');
    const maxLabel = this.makeEditableLabel(cfg.key, 'max');
    this.minLabels.set(cfg.key, minLabel);
    this.maxLabels.set(cfg.key, maxLabel);

    const scale = document.createElement('div');
    scale.className = 'slider-scale';
    scale.appendChild(minLabel);
    scale.appendChild(maxLabel);

    input.addEventListener('input', () => {
      const val = parseFloat(input.value);
      this.state.set(cfg.key, val);
    });

    this.inputs.set(cfg.key, input);

    row.appendChild(header);
    row.appendChild(input);
    row.appendChild(scale);
    return row;
  }

  private makeEditableLabel(key: string, which: 'min' | 'max'): HTMLSpanElement {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) throw new Error(`Unknown slider key: ${key}`);
    const span = document.createElement('span');
    span.className = 'slider-' + which;
    span.dataset.key = key;
    span.dataset.which = which;
    span.textContent = this.format(this.rangeStore.getEffectiveRange(key)?.[which] ?? (which === 'min' ? cfg.min : cfg.max));
    span.tabIndex = 0;
    span.title = `Click to edit ${which}`;
    span.addEventListener('click', () => this.beginEdit(span, key, which));
    span.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.beginEdit(span, key, which);
      }
    });
    return span;
  }

  private beginEdit(span: HTMLSpanElement, key: string, which: 'min' | 'max'): void {
    if (span.querySelector('input')) return;
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return;
    const current = this.rangeStore.getEffectiveRange(key)?.[which] ?? (which === 'min' ? cfg.min : cfg.max);
    const input = document.createElement('input');
    input.type = 'number';
    input.step = String(cfg.step);
    input.value = String(current);
    input.className = 'slider-bound-input';
    const other = which === 'min' ? (this.rangeStore.getEffectiveMax(key) ?? cfg.max) : (this.rangeStore.getEffectiveMin(key) ?? cfg.min);
    if (which === 'min') {
      input.max = String(other);
    } else {
      input.min = String(other);
    }
    span.textContent = '';
    span.appendChild(input);
    input.focus();
    input.select();
    const commit = () => this.commitEdit(span, key, which, input);
    const cancel = () => this.restoreLabel(span, key, which);
    input.addEventListener('blur', commit, { once: true });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        input.removeEventListener('blur', commit);
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        input.removeEventListener('blur', commit);
        cancel();
      }
    });
  }

  private commitEdit(span: HTMLSpanElement, key: string, which: 'min' | 'max', input: HTMLInputElement): void {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return;
    const parsed = parseFloat(input.value);
    if (!Number.isFinite(parsed)) {
      this.restoreLabel(span, key, which);
      return;
    }
    const currentRange = this.rangeStore.getEffectiveRange(key) ?? { min: cfg.min, max: cfg.max };
    let newMin = currentRange.min;
    let newMax = currentRange.max;
    if (which === 'min') {
      newMin = Math.min(parsed, currentRange.max - cfg.step);
      if (newMin < cfg.min - 1e9) newMin = cfg.min;
    } else {
      newMax = Math.max(parsed, currentRange.min + cfg.step);
      if (newMax > cfg.max + 1e9) newMax = cfg.max;
    }
    const isDefaultMin = Math.abs(newMin - cfg.min) < 1e-9;
    const isDefaultMax = Math.abs(newMax - cfg.max) < 1e-9;
    if (isDefaultMin && isDefaultMax) {
      this.rangeStore.resetRange(key);
    } else {
      this.rangeStore.setRange(key, newMin, newMax);
    }
    this.restoreLabel(span, key, which);
    this.state.reclamp();
    const inputEl = this.inputs.get(key);
    if (inputEl) {
      inputEl.min = String(newMin);
      inputEl.max = String(newMax);
      const v = this.state.getOne(key);
      inputEl.value = String(Math.min(newMax, Math.max(newMin, v)));
    }
  }

  private restoreLabel(span: HTMLSpanElement, key: string, which: 'min' | 'max'): void {
    span.textContent = this.format(this.rangeStore.getEffectiveRange(key)?.[which] ?? (which === 'min' ? SLIDER_CONFIG.find((s) => s.key === key)!.min : SLIDER_CONFIG.find((s) => s.key === key)!.max));
  }

  private syncAllRanges(): void {
    for (const cfg of SLIDER_CONFIG) {
      const input = this.inputs.get(cfg.key);
      const minLabel = this.minLabels.get(cfg.key);
      const maxLabel = this.maxLabels.get(cfg.key);
      const range = this.rangeStore.getEffectiveRange(cfg.key) ?? { min: cfg.min, max: cfg.max };
      if (input) {
        input.min = String(range.min);
        input.max = String(range.max);
        const v = this.state.getOne(cfg.key);
        input.value = String(Math.min(range.max, Math.max(range.min, v)));
      }
      if (minLabel && !minLabel.querySelector('input')) minLabel.textContent = this.format(range.min);
      if (maxLabel && !maxLabel.querySelector('input')) maxLabel.textContent = this.format(range.max);
    }
  }

  private syncFromState(values: Record<string, number>): void {
    for (const key of Object.keys(values)) {
      const input = this.inputs.get(key);
      const badge = this.badges.get(key);
      if (input) input.value = String(values[key]);
      if (badge) badge.textContent = this.format(values[key]);
    }
  }
}
