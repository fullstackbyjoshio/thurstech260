import { Plus, Trash2 } from 'lucide-react';
import type { Spec } from '../../lib/catalogue/types';

/**
 * Admin control for a product's structured specifications. Drop it into the inventory add/edit form and
 * save `value` to the `specs` jsonb column. Style classes: align with the admin's existing form styling.
 */
const SUGGESTIONS: { label: string; unit?: string; group: string }[] = [
  { label: 'Horsepower', unit: 'HP', group: 'Performance' },
  { label: 'Cooling capacity', unit: 'BTU', group: 'Performance' },
  { label: 'Power consumption', unit: 'W', group: 'Electrical' },
  { label: 'Voltage', unit: 'V', group: 'Electrical' },
  { label: 'Energy efficiency rating', group: 'Performance' },
  { label: 'Technology', group: 'Performance' },
  { label: 'Refrigerant', group: 'Performance' },
  { label: 'Operating mode', group: 'Performance' },
  { label: 'Noise level', unit: 'dB', group: 'Performance' },
  { label: 'Dimensions', unit: 'mm', group: 'Physical' },
  { label: 'Weight', unit: 'kg', group: 'Physical' },
  { label: 'Installation type', group: 'Installation' },
  { label: 'Airflow', unit: 'm³/h', group: 'Performance' },
  { label: 'Fan speed', unit: 'RPM', group: 'Performance' },
  { label: 'Filter class', group: 'Performance' },
  { label: 'Connectivity', group: 'Features' },
];

interface Props {
  value: Spec[];
  onChange: (next: Spec[]) => void;
}

export default function SpecsEditor({ value, onChange }: Props) {
  const update = (i: number, patch: Partial<Spec>) => onChange(value.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const remove = (i: number) => onChange(value.filter((_, k) => k !== i));
  const add = (s?: Partial<Spec>) => onChange([...value, { label: s?.label ?? '', value: '', unit: s?.unit, group: s?.group }]);
  const unused = SUGGESTIONS.filter((s) => !value.some((v) => v.label.toLowerCase() === s.label.toLowerCase()));

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold">Specifications</legend>
      <p className="text-xs text-neutral-500">Add only the specifications that apply to this product. They appear on the public product page exactly as entered.</p>

      {value.map((s, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_80px_1fr_auto] items-center gap-2">
          <input aria-label="Label" placeholder="Label" value={s.label} onChange={(e) => update(i, { label: e.target.value })} className="h-9 rounded-md border px-2 text-sm" />
          <input aria-label="Value" placeholder="Value" value={s.value} onChange={(e) => update(i, { value: e.target.value })} className="h-9 rounded-md border px-2 text-sm" />
          <input aria-label="Unit" placeholder="Unit" value={s.unit ?? ''} onChange={(e) => update(i, { unit: e.target.value || undefined })} className="h-9 rounded-md border px-2 text-sm" />
          <input aria-label="Group" placeholder="Group (optional)" value={s.group ?? ''} onChange={(e) => update(i, { group: e.target.value || undefined })} className="h-9 rounded-md border px-2 text-sm" />
          <button type="button" aria-label={`Remove ${s.label || 'specification'}`} onClick={() => remove(i)} className="grid size-9 place-items-center rounded-md border hover:bg-neutral-100">
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
      ))}

      <div className="flex flex-wrap gap-1.5">
        {unused.map((s) => (
          <button key={s.label} type="button" onClick={() => add(s)} className="rounded-full border px-2.5 py-1 text-xs hover:bg-neutral-100">+ {s.label}</button>
        ))}
        <button type="button" onClick={() => add()} className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-1 text-xs hover:bg-neutral-100">
          <Plus className="size-3" aria-hidden /> Custom spec
        </button>
      </div>
    </fieldset>
  );
}
