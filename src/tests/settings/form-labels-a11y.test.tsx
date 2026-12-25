import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import OnboardingPage from "@/app/(auth)/onboarding/page";
import { LearningPreferences } from "@/app/settings/learning-preferences";
import { WalletInfo } from "@/app/settings/wallet-info";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: (selector: (s: { jwt: string }) => unknown) =>
    selector({ jwt: "test-jwt" }),
}));

vi.mock("@/components/shared/toast", () => ({
  useToastContext: () => ({ addToast: vi.fn() }),
}));

describe("Form label accessibility (#722)", () => {
  it("exposes an accessible label for the onboarding display name input", () => {
    render(<OnboardingPage />);

    const input = screen.getByLabelText("Display name");
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute("id", "onboarding-display-name");
  });

  it("associates labels with Learning Pace and Preferred Language selects", () => {
    render(
      <LearningPreferences
        pace="moderate"
        setPace={vi.fn()}
        language="English"
        setLanguage={vi.fn()}
      />
    );

    expect(screen.getByLabelText("Learning Pace")).toHaveAttribute(
      "id",
      "settings-learning-pace"
    );
    expect(screen.getByLabelText("Preferred Language")).toHaveAttribute(
      "id",
      "settings-preferred-language"
    );
  });

  it("associates the label with the read-only Wallet Address input", () => {
    render(<WalletInfo address="GABC1234567890" />);

    expect(screen.getByLabelText("Wallet Address")).toHaveAttribute(
      "id",
      "settings-wallet-address"
    );
  });
});
