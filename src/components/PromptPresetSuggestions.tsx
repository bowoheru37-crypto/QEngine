import { PROMPT_PRESETS } from '../data/promptPresets';

type PromptPresetSuggestionsProps = {
  onSelect: (prompt: string) => void;
};

export function PromptPresetSuggestions({ onSelect }: PromptPresetSuggestionsProps) {
  return (
    <div className="flex items-center justify-center gap-2">
      {PROMPT_PRESETS.slice(0, 2).map((preset) => (
        <button
          key={preset.label}
          type="button"
          onClick={() => onSelect(preset.prompt)}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#a4f36c]"
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
