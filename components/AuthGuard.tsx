"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/config";

export function AuthGuard({
  children,
}: {
  children: (user: User) => React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setChecking(false);
        router.replace("/login");
      } else {
        setUser(nextUser);
        setChecking(false);
      }
    });
    return () => unsub();
  }, [router]);

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-glass-mesh flex flex-col">
        <header className="glass-strong mx-3 mt-3 h-14 rounded-2xl px-4 sm:px-6 flex items-center justify-between">
          <div className="h-5 w-40 rounded-lg glass-skeleton" />
          <div className="h-8 w-24 rounded-xl glass-skeleton" />
        </header>
        <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="h-8 w-44 rounded-xl glass-skeleton" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-56 rounded-2xl glass-skeleton" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  return <>{children(user)}</>;
}
