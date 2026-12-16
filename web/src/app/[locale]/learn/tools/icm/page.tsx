// /learn/tools/icm — the ICM calculator. The frame (breadcrumb, h1, notes, FAQ, JSON-LD) is ToolPage; the calculator is
// client-side (icm-view.tsx).
import type { Metadata } from "next";
import { IcmView } from "@/components/learn/tools/icm-view";
import { ToolPage, toolMetadata } from "@/components/learn/tools/tool-page";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolMetadata("icm", (await params).locale as Locale);
}

export default async function IcmPage({ params }: Props) {
  return (
    <ToolPage tool="icm" locale={(await params).locale as Locale}>
      <IcmView />
    </ToolPage>
  );
}
