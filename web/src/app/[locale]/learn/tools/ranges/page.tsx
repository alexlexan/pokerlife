// /learn/tools/ranges — preflop charts. The frame (breadcrumb, h1, notes, FAQ, JSON-LD) is ToolPage; the chart is
// client-side (ranges/ranges-view.tsx).
import type { Metadata } from "next";
import { RangesView } from "@/components/learn/tools/ranges/ranges-view";
import { ToolPage, toolMetadata } from "@/components/learn/tools/tool-page";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolMetadata("ranges", (await params).locale as Locale);
}

export default async function RangesPage({ params }: Props) {
  return (
    <ToolPage tool="ranges" locale={(await params).locale as Locale}>
      <RangesView />
    </ToolPage>
  );
}
