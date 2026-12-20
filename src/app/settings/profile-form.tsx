import { useEffect, useState } from "react";
import { useToastContext } from "@/components/shared/toast";
import { getProfile, updateProfile } from "@/lib/api/auth";
import { SUPPORTED_LANGUAGES } from "@/lib/constants/languages";
import { AvatarUpload } from "@/components/shared/avatar-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LearningPreferences, type Pace } from "./learning-preferences";
import { Loader2, Save } from "lucide-react";

interface ProfileFormProps {
  jwt: string;
  walletAddress: string | null;
  onLoadingChange: (loading: boolean) => void;
  walletInfo?: React.ReactNode;
}
export function ProfileForm({
  jwt,
  walletAddress,
  onLoadingChange,
  walletInfo,
}: ProfileFormProps) {
  const { addToast } = useToastContext();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [background, setBackground] = useState("");
  const [learningGoals, setLearningGoals] = useState("");
  const [pace, setPace] = useState<Pace>("moderate");
  const [language, setLanguage] = useState<string>(SUPPORTED_LANGUAGES[0]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    onLoadingChange(true);
    getProfile(jwt)
      .then((profile) => {
        if (!active) return;
        setDisplayName(profile.displayName ?? "");
        setBackground(profile.background ?? "");
        setLearningGoals((profile.learningGoals ?? []).join(", "));
        setPace(profile.preferredPace ?? "moderate");
        setLanguage(profile.language ?? SUPPORTED_LANGUAGES[0]);
      })
      .catch(() => {
        if (active) addToast("Failed to load profile", "error");
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        onLoadingChange(false);
      });
    return () => {
      active = false;
    };
  }, [jwt, addToast, onLoadingChange]);

  const handleSave = async () => {
    if (!jwt) return;
    setSaving(true);
    try {
      await updateProfile(jwt, {
        displayName: displayName.trim(),
        background: background.trim(),
        learningGoals: learningGoals
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean),
        preferredPace: pace,
        language,
      });
      addToast("Profile updated successfully", "success");
    } catch {
      addToast("Failed to update profile", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Profile Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Avatar Upload — upload is not yet wired to a backend (#486).
              Show a clear "coming soon" placeholder instead of a fake success. */}
        <div className="flex flex-col items-center mb-6 gap-2">
          <AvatarUpload
            currentAvatarUrl={undefined}
            name={displayName || walletAddress || "User"}
            onUpload={async () => {
              addToast("Avatar upload is not yet available", "info");
            }}
          />
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Avatar upload coming soon
          </p>
        </div>

        {/* Display Name */}
        <div className="space-y-2">
          <label
            htmlFor="displayName"
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Display Name
          </label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your display name"
            maxLength={50}
          />
        </div>

        {/* Background */}
        <div className="space-y-2">
          <label
            htmlFor="background"
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Background
          </label>
          <textarea
            id="background"
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            placeholder="Tell us about your background (e.g. software developer, 3 years experience)"
            rows={3}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500"
            maxLength={500}
          />
        </div>

        {/* Learning Goals */}
        <div className="space-y-2">
          <label
            htmlFor="learningGoals"
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Learning Goals
          </label>
          <Input
            id="learningGoals"
            value={learningGoals}
            onChange={(e) => setLearningGoals(e.target.value)}
            placeholder="e.g. smart contracts, DeFi, Stellar development"
          />
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Separate goals with commas
          </p>
        </div>

        <LearningPreferences
          pace={pace}
          setPace={setPace}
          language={language}
          setLanguage={setLanguage}
        />

        {walletInfo}

        {/* Save button */}
        <div className="flex justify-end pt-4">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Changes
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
