// /learn/tools/equity — the poker equity calculator. The frame (breadcrumb, h1, notes, FAQ, JSON-LD) is ToolPage; the calculator is
// client-side (equity-view.tsx).
import type { Metadata } from "next";
import { EquityView } from "@/components/learn/tools/equity-view";
import { ToolPage, toolMetadata } from "@/components/learn/tools/tool-page";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolMetadata("equity", (await params).locale as Locale);
}

export default async function EquityPage({ params }: Props) {
  return (
    <ToolPage tool="equity" locale={(await params).locale as Locale}>
      <EquityView />
    </ToolPage>
  );
}
