"use client";

import { Button } from "@ui-sdk/react/button";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { textButton } from "@/components/ui/popup-classes";

import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en-GB">
      <body className="min-h-screen bg-white p-8 font-sans text-neutral-950">
        <h1 className="text-xl font-semibold">This page could not be shown</h1>
        <Button type="button" className={`${textButton} mt-4 text-sm`} onClick={() => reset()}>
          Try again
        </Button>
      </body>
    </html>
  );
}
