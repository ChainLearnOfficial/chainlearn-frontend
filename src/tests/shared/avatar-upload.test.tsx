import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("react-easy-crop", () => ({
  default: () => <div data-testid="cropper" />,
}));

vi.mock("@/components/shared/toast", () => ({
  useToastContext: () => ({ addToast: vi.fn() }),
}));

import { AvatarUpload } from "@/components/shared/avatar-upload";

describe("AvatarUpload blob URL lifecycle", () => {
  let counter = 0;
  const createSpy = vi.fn(() => `blob:mock-${++counter}`);
  const revokeSpy = vi.fn();

  beforeEach(() => {
    counter = 0;
    createSpy.mockClear();
    revokeSpy.mockClear();
    URL.createObjectURL = createSpy as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeSpy as unknown as typeof URL.revokeObjectURL;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function selectImage(container: HTMLElement) {
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = new File(["img"], "a.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });
  }

  function renderUpload() {
    return render(<AvatarUpload name="Ada Lovelace" onUpload={vi.fn()} />);
  }

  it("revokes the blob URL when the crop dialog is cancelled", async () => {
    const user = userEvent.setup();
    const { container } = renderUpload();
    selectImage(container);
    await screen.findByRole("dialog");
    expect(createSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /cancel/i }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-1");
  });

  it("revokes the blob URL when the dialog is dismissed with Escape", async () => {
    const user = userEvent.setup();
    const { container } = renderUpload();
    selectImage(container);
    await screen.findByRole("dialog");

    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-1");
  });

  it("revokes every blob URL across repeated uploads", async () => {
    const user = userEvent.setup();
    const { container } = renderUpload();
    for (let i = 0; i < 3; i++) {
      selectImage(container);
      await screen.findByRole("dialog");
      await user.click(screen.getByRole("button", { name: /cancel/i }));
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      );
    }
    expect(createSpy).toHaveBeenCalledTimes(3);
    expect(revokeSpy.mock.calls.map((c) => c[0])).toEqual([
      "blob:mock-1",
      "blob:mock-2",
      "blob:mock-3",
    ]);
  });

  it("revokes an outstanding blob URL on unmount", async () => {
    const { container, unmount } = renderUpload();
    selectImage(container);
    await screen.findByRole("dialog");
    unmount();
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-1");
  });
});
