import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { useState } from 'react';
import NumberInput from '@/components/number-input';
import { COMPONENT_LABELS } from './constants';
import { ComponentWeight } from './types';

interface Props {
    weights: ComponentWeight[];
    processing: boolean;
    dirty: boolean;
    inheritedFrom?: string | null;
    onWeightChange: (index: number, value: number) => void;
    onToggle: (index: number) => void;
    onSave: (options: { applyToOthers: boolean }) => void;
}

export default function WeightConfigPanel({ weights, processing, dirty, inheritedFrom = null, onWeightChange, onToggle, onSave }: Props) {
    const [expanded, setExpanded] = useState(false);
    const [applyToOthers, setApplyToOthers] = useState(true);

    const totalWeight = weights
        .filter((item) => item.enabled)
        .reduce((sum, item) => sum + Number(item.weight || 0), 0);

    const totalOk = Math.abs(totalWeight - 100) <= 0.01;

    const canApplyNow = !dirty && applyToOthers && totalOk;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!totalOk) return;
        onSave({ applyToOthers });
    };

    if (weights.length === 0) return null;

    return (
        <form onSubmit={handleSubmit} className="border-b border-slate-200 bg-slate-50">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="font-medium text-slate-900">Component weights</span>
                    <span role={totalOk ? undefined : 'alert'} className={totalOk ? 'text-emerald-700' : 'font-medium text-red-600'}>
                        {totalOk ? 'Total 100%' : `Total ${Number(totalWeight.toFixed(2))}%, must be 100%`}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                        <input
                            type="checkbox"
                            checked={applyToOthers}
                            onChange={(e) => setApplyToOthers(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300"
                        />
                        Use for my other classes and periods too
                    </label>

                    <button
                        type="button"
                        onClick={() => setExpanded((prev) => !prev)}
                        aria-expanded={expanded}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                        {expanded ? 'Hide weights' : 'Edit weights'}
                        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    {(dirty || canApplyNow) && (
                        <button
                            type="submit"
                            disabled={processing || !totalOk}
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {processing ? 'Saving...' : dirty ? 'Save weights' : 'Apply now'}
                        </button>
                    )}
                </div>
            </div>

            {inheritedFrom && !dirty && (
                <div className="mx-4 mb-3 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                        These weights were copied from <span className="font-medium">{inheritedFrom}</span>. Edit and save to customize this class.
                    </p>
                </div>
            )}

            {expanded && (
                <div className="border-t border-slate-200 px-4 py-4">
                    <p className="mb-3 text-xs text-slate-500">
                        Tick the components to count. The table updates right away; save to keep your changes.
                    </p>
                    <div className="grid justify-start gap-x-3 gap-y-3 sm:grid-cols-[repeat(2,auto_auto)] lg:grid-cols-[repeat(4,auto_auto)]">
                        {weights.map((item, index) => (
                            <div key={item.type} className="contents">
                                <label className={`flex items-center gap-2 text-sm text-slate-800 ${item.enabled ? '' : 'opacity-60'}`}>
                                    <input
                                        type="checkbox"
                                        checked={item.enabled}
                                        onChange={() => onToggle(index)}
                                        className="h-4 w-4 rounded border-slate-300"
                                    />
                                    {COMPONENT_LABELS[item.type] ?? item.type}
                                </label>
                                <div className={`flex items-center gap-1 pr-8 ${item.enabled ? '' : 'opacity-60'}`}>
                                    <NumberInput
                                        allowDecimal
                                        max={100}
                                        fallback="0"
                                        value={item.weight}
                                        disabled={!item.enabled}
                                        onChange={(v) => onWeightChange(index, v === '' ? 0 : Number(v))}
                                        aria-label={`${COMPONENT_LABELS[item.type] ?? item.type} weight`}
                                        className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-right text-sm tabular-nums focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                    />
                                    <span className="text-sm text-slate-500">%</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </form>
    );
}