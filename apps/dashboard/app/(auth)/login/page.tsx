import { Suspense } from "react";

import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  // LoginForm reads ?next=... (useSearchParams), which needs a Suspense boundary
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
