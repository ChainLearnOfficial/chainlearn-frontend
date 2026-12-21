import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "./notifications";
import type { AppNotification } from "@/types/notification";

vi.mock("./client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  requireApiData: vi.fn((data: unknown) => {
    if (data === null) {
      throw new Error("The API returned an empty response body.");
    }
    return data;
  }),
}));

vi.mock("./auth", () => ({
  getValidToken: vi.fn(),
}));

import { apiClient, requireApiData } from "./client";
import { getValidToken } from "./auth";

const mockGet = vi.mocked(apiClient.get);
const mockPost = vi.mocked(apiClient.post);
const mockRequireApiData = vi.mocked(requireApiData);
const mockGetValidToken = vi.mocked(getValidToken);

const sampleNotifications: AppNotification[] = [
  {
    id: "notif-1",
    type: "reward_claimed",
    title: "Reward Claimed",
    message: "You claimed 10 LEARN tokens.",
    read: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockGetValidToken.mockResolvedValue("valid-jwt");
});

describe("notifications API", () => {
  describe("getNotifications", () => {
    it("fetches notifications using the valid token and signal", async () => {
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: sampleNotifications, success: true });

      const result = await getNotifications("fallback-jwt", signal);

      expect(result).toEqual(sampleNotifications);
      expect(mockGet).toHaveBeenCalledWith(
        "/notifications",
        "valid-jwt",
        signal
      );
      expect(mockRequireApiData).toHaveBeenCalledWith(sampleNotifications);
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockGet.mockResolvedValue({ data: [], success: true });

      const result = await getNotifications("fallback-jwt");

      expect(result).toEqual([]);
      expect(mockGet).toHaveBeenCalledWith(
        "/notifications",
        "fallback-jwt",
        undefined
      );
    });

    it("throws on empty response body", async () => {
      mockGet.mockResolvedValue({ data: null, success: true });
      await expect(getNotifications("jwt")).rejects.toThrow(
        "The API returned an empty response body."
      );
    });

    it("throws on API error", async () => {
      mockGet.mockRejectedValue(new Error("unauthorized"));
      await expect(getNotifications("bad")).rejects.toThrow("unauthorized");
    });
  });

  describe("markNotificationAsRead", () => {
    it("posts to the notification read endpoint with valid token and signal", async () => {
      const signal = new AbortController().signal;
      mockPost.mockResolvedValue({ data: undefined, success: true });

      await markNotificationAsRead("notif-1", "fallback-jwt", signal);

      expect(mockPost).toHaveBeenCalledWith(
        "/notifications/notif-1/read",
        {},
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockPost.mockResolvedValue({ data: undefined, success: true });

      await markNotificationAsRead("notif-1", "fallback-jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/notifications/notif-1/read",
        {},
        "fallback-jwt",
        undefined
      );
    });

    it("encodes notification ID in the path", async () => {
      mockPost.mockResolvedValue({ data: undefined, success: true });

      await markNotificationAsRead("notif/1?x", "jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/notifications/notif%2F1%3Fx/read",
        {},
        "valid-jwt",
        undefined
      );
    });

    it("throws on blank notification ID without calling API", async () => {
      await expect(markNotificationAsRead("  ", "jwt")).rejects.toThrow(
        "notificationId must be a non-empty path identifier."
      );
      expect(mockPost).not.toHaveBeenCalled();
    });

    it("throws on API error", async () => {
      mockPost.mockRejectedValue(new Error("not found"));
      await expect(markNotificationAsRead("bad", "jwt")).rejects.toThrow(
        "not found"
      );
    });
  });

  describe("markAllNotificationsAsRead", () => {
    it("posts to read-all endpoint with valid token and signal", async () => {
      const signal = new AbortController().signal;
      mockPost.mockResolvedValue({ data: undefined, success: true });

      await markAllNotificationsAsRead("fallback-jwt", signal);

      expect(mockPost).toHaveBeenCalledWith(
        "/notifications/read-all",
        {},
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockPost.mockResolvedValue({ data: undefined, success: true });

      await markAllNotificationsAsRead("fallback-jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/notifications/read-all",
        {},
        "fallback-jwt",
        undefined
      );
    });

    it("throws on API error", async () => {
      mockPost.mockRejectedValue(new Error("server error"));
      await expect(markAllNotificationsAsRead("jwt")).rejects.toThrow(
        "server error"
      );
    });
  });
});
