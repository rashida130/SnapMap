import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export default function Page() {
  return (
    <Suspense fallback={<p className="page-offset text-center">Loading…</p>}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
