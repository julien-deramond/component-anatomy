import type { Meta, StoryObj } from '@storybook/html-vite';
import type { AnatomyParameters } from '@component-anatomy/storybook';

const meta: Meta = {
  title: 'Components/Text field',
  render: () => {
    const el = document.createElement('label');
    el.className = 'sb-field';
    el.innerHTML = `
      <span class="sb-field-label" data-part="label">Email</span>
      <span class="sb-field-box" data-part="container">
        <span class="sb-field-prefix" data-part="leading-icon">@</span>
        <input class="sb-field-input" data-part="input" type="email" placeholder="you@example.com" />
      </span>
      <span class="sb-field-hint" data-part="hint">We never share your email.</span>
    `;
    return el;
  },
};

export default meta;
type Story = StoryObj;

const parts = [
  { id: 'label', name: 'Label', description: 'Names the field.' },
  { id: 'container', name: 'Container', description: 'Holds the icon and the input.' },
  { id: 'leading-icon', name: 'Leading icon', description: 'Optional hint about the expected value.' },
  { id: 'input', name: 'Input', description: 'Where the value is typed. It sits inside the container.' },
  { id: 'hint', name: 'Hint', description: 'Help text under the field.' },
];

export const Anatomy: Story = {
  parameters: {
    anatomy: { parts } satisfies AnatomyParameters,
  },
};

/**
 * `markers: true` numbers every part at once, in the order of `parts`: a
 * badge on each part in the canvas, the same number in the Anatomy panel.
 * The input gets its own badge even though it sits inside the container.
 */
export const Markers: Story = {
  parameters: {
    anatomy: { parts, markers: true } satisfies AnatomyParameters,
  },
};
