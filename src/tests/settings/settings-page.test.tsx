import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SettingsPage from "@/app/settings/page";

const mocks = vi.hoisted(() => ({
  addToast: vi.fn(),
  push: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  revoke: vi.fn(),
  state: {
    isAuthenticated: true,
    jwt: "mock-jwt",
    walletAddress: "mock-address",
  },
}));

vi.mock("next/navigation", () => {
  const router = { push: mocks.push };
  return { useRouter: () => router };
});
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => mocks.state }));
vi.mock("@/lib/api/auth", () => ({
  getProfile: mocks.getProfile,
  updateProfile: mocks.updateProfile,
}));
vi.mock("@/components/shared/toast", () => ({
  useToastContext: () => ({ addToast: mocks.addToast }),
}));
vi.mock("@/components/shared/avatar-upload", () => ({
  AvatarUpload: ({ name }: { name: string }) => <span>{name}</span>,
}));
vi.mock("@/lib/hooks/use-sessions", () => ({
  useSessions: () => ({
    loading: false,
    revokingId: null,
    revoke: mocks.revoke,
    sessions: [
      { id: "current", device: "This browser", isCurrent: true },
      { id: "other", device: "Other phone", isCurrent: false },
    ],
  }),
}));

describe("Settings page", () => {
  beforeEach(() => {
    mocks.state.isAuthenticated = true;
    vi.clearAllMocks();
    mocks.getProfile.mockResolvedValue({
      displayName: "Test Student",
      background: "Student",
      learningGoals: ["UI", "accessibility"],
      preferredPace: "fast",
      language: "English",
    });
    mocks.updateProfile.mockResolvedValue(undefined);
    mocks.revoke.mockResolvedValue(true);
  });

  it("loads the profile, saves changes and preserves wallet and session controls", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);
    expect(
      screen.getByRole("status", { name: "Loading settings" })
    ).toBeInTheDocument();
    const name = await screen.findByRole("textbox", { name: "Display Name" });
    expect(name).toHaveValue("Test Student");
    expect(screen.getByLabelText("Wallet Address")).toHaveValue("mock-address");
    expect(screen.getByLabelText("Wallet Address")).toBeDisabled();
    expect(screen.getByText("Current Session")).toBeInTheDocument();
    await user.clear(name);
    await user.type(name, "  New Name  ");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(mocks.updateProfile).toHaveBeenCalledWith("mock-jwt", {
      displayName: "New Name",
      background: "Student",
      learningGoals: ["UI", "accessibility"],
      preferredPace: "fast",
      language: "English",
    });
    await user.click(screen.getByRole("button", { name: "Revoke" }));
    expect(mocks.revoke).toHaveBeenCalledWith("other");
  });

  it("redirects signed-out visitors without loading the profile", async () => {
    mocks.state.isAuthenticated = false;
    render(<SettingsPage />);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/connect"));
    expect(mocks.getProfile).not.toHaveBeenCalled();
  });
});
