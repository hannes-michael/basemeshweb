import type { PoseState } from '../state/PoseState.js';

export class PosePanel {
  private readonly state: PoseState;
  private readonly inputs = new Map<string, HTMLInputElement>();
  private readonly badges = new Map<string, HTMLSpanElement>();

  constructor(state: PoseState) {
    this.state = state;
  }

  mount(root: HTMLElement): void {
    root.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'slider-row pose-row';
    row.title = 'Shoulder rotation: 0 = T-pose, -1 = arms down, +1 = arms overhead';

    const label = document.createElement('label');
    label.className = 'slider-label';
    label.textContent = 'Arm Rotation';
    label.htmlFor = 'pose-arm-rotation';

    const badge = document.createElement('span');
    badge.className = 'slider-value';
    badge.textContent = this.format(0);
    this.badges.set('armRotation', badge);

    const header = document.createElement('div');
    header.className = 'slider-header';
    header.appendChild(label);
    header.appendChild(badge);

    const input = document.createElement('input');
    input.id = 'pose-arm-rotation';
    input.type = 'range';
    input.min = '-1';
    input.max = '1';
    input.step = '0.01';
    input.value = '0';
    input.setAttribute('aria-label', 'Arm Rotation');
    input.addEventListener('input', () => {
      const val = parseFloat(input.value);
      this.state.setArmRotation(val);
    });
    this.inputs.set('armRotation', input);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'pose-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.title = 'Reset arm rotation to T-pose';
    resetBtn.addEventListener('click', () => {
      this.state.reset();
    });

    row.appendChild(header);
    row.appendChild(input);
    row.appendChild(resetBtn);
    root.appendChild(row);

    this.state.subscribe((armRotation) => this.syncFromState(armRotation));
  }

  private syncFromState(armRotation: number): void {
    const input = this.inputs.get('armRotation');
    const badge = this.badges.get('armRotation');
    if (input) input.value = String(armRotation);
    if (badge) badge.textContent = this.format(armRotation);
  }

  private format(v: number): string {
    return v.toFixed(2);
  }
}
