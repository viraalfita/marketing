"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useHasAnyAdmin } from "@/hooks/useUserRole";
import { Header } from "@/components/Header";
import { Dashboard } from "@/components/Dashboard";
import { AuthForm } from "@/components/AuthForm";
import { FirstAdminSetup } from "@/components/FirstAdminSetup";
import { Loader2 } from "lucide-react";

export default function HomePage() {
  const { user, role, loading, refresh } = useAuth();
  const { data: hasAdmin, isLoading: adminCheckLoading } = useHasAnyAdmin();
  const [setupComplete, setSetupComplete] = useState(false);

  if (loading || (user && adminCheckLoading)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <AuthForm />;
  }

  const userRole = role ?? "marketer";
  const showFirstAdminSetup = !hasAdmin && !setupComplete;

  const handleSetupComplete = () => {
    setSetupComplete(true);
    refresh();
  };

  return (
    <div className="min-h-screen bg-background">
      {showFirstAdminSetup && <FirstAdminSetup onComplete={handleSetupComplete} />}
      <Header userRole={userRole} />
      <Dashboard userRole={userRole} />
    </div>
  );
}
