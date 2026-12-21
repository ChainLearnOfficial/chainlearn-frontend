import { beforeEach, describe, expect, it, vi } from "vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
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
const mockPush = vi.fn();
const mockAddToast = vi.fn();
const mockRevoke = vi.fn();
const mockGetProfile = vi.fn();
const mockUpdateProfile = vi.fn();
const mockUploadAvatar = vi.fn();

const mockSessions = [
  {
    id: "session-current",
    device: "MacBook Pro",
    browser: "Chrome",
    os: "macOS",
    ipAddress: "192.168.1.1",
    lastActive: "Just now",
    createdAt: "2026-01-01T00:00:00Z",
    isCurrent: true,
  },
  {
    id: "session-other",
    device: "iPhone 15",
    browser: "Safari",
    os: "iOS",
    ipAddress: "10.0.0.2",
    lastActive: "2 hours ago",
    createdAt: "2026-01-01T00:00:00Z",
    isCurrent: false,
  },
];

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/lib/hooks/use-auth", () => ({
  useAuth: () => ({
    jwt: "test-jwt",
    isAuthenticated: true,
    walletAddress: "GABC1234567890",
  }),
}));

vi.mock("@/components/shared/toast", () => ({
  useToastContext: () => ({
    addToast: mockAddToast,
  }),
}));

vi.mock("@/lib/hooks/use-sessions", () => ({
  useSessions: () => ({
    sessions: mockSessions,
    loading: false,
    revokingId: null,
    revoke: mockRevoke,
  }),
}));

vi.mock("@/lib/api/auth", () => ({
  getProfile: (...args: unknown[]) => mockGetProfile(...args),
  updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  uploadAvatar: (...args: unknown[]) => mockUploadAvatar(...args),
}));

vi.mock("@/components/shared/avatar-upload", () => ({
  AvatarUpload: ({
    currentAvatarUrl,
    name,
    onUpload,
  }: {
    currentAvatarUrl?: string;
    name: string;
    onUpload: (file: File) => Promise<void>;
  }) => (
    <div data-testid="avatar-upload" data-avatar-url={currentAvatarUrl ?? ""}>
      <span>{name}</span>
      <button
        type="button"
        onClick={() => {
          const file = new File(["avatar-bytes"], "avatar.jpg", {
            type: "image/jpeg",
          });
          void onUpload(file).catch(() => {});
        }}
      >
        Trigger Avatar Upload
      </button>
    </div>
  ),
}));

describe("SettingsPage session revocation confirmation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetProfile.mockResolvedValue({
      id: "user-1",
      walletAddress: "GABC1234567890",
      displayName: "Alice",
      background: "Developer",
      learningGoals: ["Soroban"],
      preferredPace: "moderate",
      language: "English",
      avatarUrl: "https://cdn.example.com/initial-avatar.jpg",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    });
    mockRevoke.mockResolvedValue(undefined);
    mockUploadAvatar.mockResolvedValue({
      avatarUrl: "https://cdn.example.com/new-avatar.jpg",
    });
    mockUpdateProfile.mockResolvedValue({
      avatarUrl: "https://cdn.example.com/new-avatar.jpg",
    });
  });

  it("opens a confirmation dialog before revoking a session and can be cancelled", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText("iPhone 15")).toBeInTheDocument();
    });

    const revokeButtons = screen.getAllByRole("button", { name: /revoke/i });
    await user.click(revokeButtons[1]);

    expect(screen.getByText("Revoke Session?")).toBeInTheDocument();
    expect(mockRevoke).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByText("Revoke Session?")).not.toBeInTheDocument();
    });
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it("revokes the session after confirming in the dialog", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText("iPhone 15")).toBeInTheDocument();
    });

    const revokeButtons = screen.getAllByRole("button", { name: /revoke/i });
    await user.click(revokeButtons[1]);

    await user.click(screen.getByRole("button", { name: "Revoke Session" }));

    await waitFor(() => {
      expect(mockRevoke).toHaveBeenCalledWith("session-other");
    });
    expect(mockAddToast).toHaveBeenCalledWith(
      "Session revoked successfully",
      "success"
    );
  });

  it("shows a warning when revoking the current session", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
    });

    const revokeButtons = screen.getAllByRole("button", { name: /revoke/i });
    await user.click(revokeButtons[0]);

    expect(screen.getByText("Revoke Current Session?")).toBeInTheDocument();
    expect(
      screen.getByText(/warning: you are about to revoke your current session/i)
    ).toBeInTheDocument();
    expect(mockRevoke).not.toHaveBeenCalled();
  });
});

describe("SettingsPage avatar upload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetProfile.mockResolvedValue({
      id: "user-1",
      walletAddress: "GABC1234567890",
      displayName: "Alice",
      background: "Developer",
      learningGoals: ["Soroban"],
      preferredPace: "moderate",
      language: "English",
      avatarUrl: "https://cdn.example.com/initial-avatar.jpg",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    });
    mockUploadAvatar.mockResolvedValue({
      avatarUrl: "https://cdn.example.com/new-avatar.jpg",
    });
    mockUpdateProfile.mockResolvedValue({
      avatarUrl: "https://cdn.example.com/new-avatar.jpg",
    });
  });

  it("loads the profile avatarUrl and updates it after uploading a new avatar", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("avatar-upload")).toHaveAttribute(
        "data-avatar-url",
        "https://cdn.example.com/initial-avatar.jpg"
      );
    });

    await user.click(
      screen.getByRole("button", { name: "Trigger Avatar Upload" })
    );

    await waitFor(() => {
      expect(mockUploadAvatar).toHaveBeenCalledWith(
        "test-jwt",
        expect.any(File)
      );
      expect(mockUpdateProfile).toHaveBeenCalledWith("test-jwt", {
        avatarUrl: "https://cdn.example.com/new-avatar.jpg",
      });
      expect(screen.getByTestId("avatar-upload")).toHaveAttribute(
        "data-avatar-url",
        "https://cdn.example.com/new-avatar.jpg"
      );
    });
  });

  it("keeps the existing avatarUrl when upload fails", async () => {
    mockUploadAvatar.mockRejectedValueOnce(new Error("Upload failed"));
    const user = userEvent.setup();
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("avatar-upload")).toHaveAttribute(
        "data-avatar-url",
        "https://cdn.example.com/initial-avatar.jpg"
      );
    });

    await user.click(
      screen.getByRole("button", { name: "Trigger Avatar Upload" })
    );

    await waitFor(() => {
      expect(mockUploadAvatar).toHaveBeenCalled();
    });
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(screen.getByTestId("avatar-upload")).toHaveAttribute(
      "data-avatar-url",
      "https://cdn.example.com/initial-avatar.jpg"
    );
  });
});
