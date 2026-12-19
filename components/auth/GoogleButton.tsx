"use client";

import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";

/** A real link to the backend, which owns the OAuth state and credentials. */
export function GoogleButton() {
  const googleUrl = `${API_BASE_URL}/api/auth/google`;

  return (
    <Button
      render={<a href={googleUrl} />}
      variant="outline"
      size="lg"
      className="h-11 w-full gap-3"
      aria-label="Continue with Google"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.56-.2-2.3H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.62v3.01h3.87c2.26-2.09 3.57-5.17 3.57-8.84Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.89l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.32v3.11A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.29 14.31a7.2 7.2 0 0 1 0-4.62V6.58H1.32a12 12 0 0 0 0 10.84l3.97-3.11Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.17 15.24 0 12 0A12 12 0 0 0 1.32 6.58l3.97 3.11C6.23 6.86 8.88 4.75 12 4.75Z"
        />
      </svg>
      Continue with Google
    </Button>
  );
}
