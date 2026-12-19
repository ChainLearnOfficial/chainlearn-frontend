import type { Metadata } from "next";
import { apiClient, requireApiData } from "@/lib/api/client";
import { encodePathParam } from "@/lib/api/path";
import type { Module } from "@/types/course";

interface PageProps {
  params: { courseId: string; moduleId: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { courseId, moduleId } = params;

  try {
    const response = await apiClient.get<Module>(
      `/courses/${encodePathParam(courseId, "courseId")}/modules/${encodePathParam(moduleId, "moduleId")}`,
    );
    const mod = requireApiData(response.data);
    return {
      title: mod.title,
      description: mod.description || "Learn with interactive lessons on ChainLearn.",
    };
  } catch {
    return {
      title: "Module",
      description: "Learn with interactive lessons on ChainLearn.",
    };
  }
}

export default function ModuleLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
