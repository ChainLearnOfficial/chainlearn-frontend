import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseModuleContent, markModuleComplete } from "./courses";
import type { Module, ModuleContent } from "@/types/course";

vi.mock("./client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  requireApiData: vi.fn((data: unknown) => {
    if (data == null) {
      throw new Error("The API returned an empty response body.");
    }
    return data;
  }),
}));

vi.mock("./auth", () => ({
  getValidToken: vi.fn(),
}));

import { apiClient } from "./client";
import { getValidToken } from "./auth";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getValidToken).mockResolvedValue("valid-jwt");
});

function createModule(
  contentType: Module["contentType"],
  content: Module["content"]
): Module {
  return {
    id: "module-1",
    courseId: "course-1",
    title: "Module",
    description: "Description",
    order: 1,
    contentType,
    content,
    estimatedMinutes: 10,
  };
}

describe("parseModuleContent", () => {
  it("parses string-backed text content", () => {
    expect(parseModuleContent(createModule("text", "<p>Lesson</p>"))).toEqual({
      type: "text",
      body: "<p>Lesson</p>",
    });
  });

  it("parses string-backed video and interactive content", () => {
    expect(parseModuleContent(createModule("video", "/lesson.mp4"))).toEqual({
      type: "video",
      url: "/lesson.mp4",
    });
    expect(
      parseModuleContent(createModule("interactive", "challenge-1"))
    ).toEqual({
      type: "interactive",
      challengeId: "challenge-1",
    });
  });

  it("preserves structured module content", () => {
    const content: ModuleContent = {
      type: "interactive",
      challengeId: "challenge-2",
      instructions: "Complete the task",
    };
    expect(parseModuleContent(createModule("interactive", content))).toBe(
      content
    );
  });
});

describe("markModuleComplete", () => {
  it("treats a 204 No Content response as success", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: null,
      success: true,
    } as never);

    await expect(
      markModuleComplete("course-1", "module-1", "fallback")
    ).resolves.toEqual({ success: true });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/courses/course-1/modules/module-1/complete",
      {},
      "valid-jwt",
      undefined
    );
  });

  it("returns the server result when a body is present", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { success: false },
      success: true,
    } as never);

    await expect(
      markModuleComplete("course-1", "module-1", "fallback")
    ).resolves.toEqual({ success: false });
  });
});
