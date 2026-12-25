import { SUPPORTED_LANGUAGES } from "@/lib/constants/languages";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PACE_OPTIONS = [
  { value: "slow", label: "Slow — take my time" },
  { value: "moderate", label: "Moderate — steady pace" },
  { value: "fast", label: "Fast — intensive learning" },
] as const;

export type Pace = (typeof PACE_OPTIONS)[number]["value"];

interface LearningPreferencesProps {
  pace: Pace;
  setPace: (pace: Pace) => void;
  language: string;
  setLanguage: (language: string) => void;
}

export function LearningPreferences({
  pace,
  setPace,
  language,
  setLanguage,
}: LearningPreferencesProps) {
  return (
    <>
      {/* Pace */}
      <div className="space-y-2">
        <label
          htmlFor="settings-learning-pace"
          className="text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Learning Pace
        </label>
        <Select value={pace} onValueChange={(v) => setPace(v as Pace)}>
          <SelectTrigger id="settings-learning-pace">
            <SelectValue placeholder="Select pace" />
          </SelectTrigger>
          <SelectContent>
            {PACE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Language */}
      <div className="space-y-2">
        <label
          htmlFor="settings-preferred-language"
          className="text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Preferred Language
        </label>
        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger id="settings-preferred-language">
            <SelectValue placeholder="Select language" />
          </SelectTrigger>
          <SelectContent>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <SelectItem key={lang} value={lang}>
                {lang}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
