"use client";

import { Suspense } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import AcademicStructureWorkspace from "@/components/AcademicStructureWorkspace";
import { Skeleton } from "@/components/ui/primitives";

export default function SubjectsPage() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-14" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        }
      >
        <AcademicStructureWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
