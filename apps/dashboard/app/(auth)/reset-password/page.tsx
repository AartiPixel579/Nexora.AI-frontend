import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  // The form reads ?uid=...&token=... (useSearchParams), which needs a Suspense boundary
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
