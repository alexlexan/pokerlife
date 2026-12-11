"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { getQueryClient } from "@/lib/query-client";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "@/components/theme-provider";
import { NextIntlClientProvider } from "next-intl";
import type { AbstractIntlMessages } from "next-intl";
import { TIME_ZONE } from "@/i18n/routing";
import { QuizClaim } from "@/components/learn/quiz-claim";

interface ProvidersProps {
  children: React.ReactNode;
  messages: AbstractIntlMessages;
  locale: string;
}

export function Providers({ children, messages, locale }: ProvidersProps) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
          {/* A client provider does not inherit i18n/request.ts: pass the same time zone explicitly. */}
          <NextIntlClientProvider messages={messages} locale={locale} timeZone={TIME_ZONE}>
            {children}
            {/* a guest's quiz 10/10 is credited on whatever page they sign in */}
            <QuizClaim />
          </NextIntlClientProvider>
        </ThemeProvider>
      </SessionProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
