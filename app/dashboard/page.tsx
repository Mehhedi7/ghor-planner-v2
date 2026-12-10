"use client";

import { AuthGuard } from "@/components/AuthGuard";
import { DashboardClient } from "@/components/DashboardClient";

export default function DashboardPage() {
  return (
    <AuthGuard>
      {(user) => <DashboardClient userId={user.uid} userEmail={user.email} />}
    </AuthGuard>
  );
}
