// Renders a document from src/lib/legal.ts. These routes sit outside every guard in the root
// layout, so they open the same way in the app, signed out, and as public web pages.
import { type Href, router } from "expo-router";
import { type ReactNode } from "react";
import { Text, View } from "react-native";

import { Card, LinkButton, Screen, TopBar } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import { type LegalBlock, type LegalDoc, LEGAL_UPDATED } from "@/lib/legal";

const OTHER_PAGES: { label: string; href: Href }[] = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Delete data", href: "/delete-data" },
];

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === "string") return <Text className="font-regular text-base leading-6 text-ink">{block}</Text>;
  return (
    <View className="gap-2">
      {block.bullets.map((item) => (
        <View key={item} className="flex-row gap-2.5 pl-1">
          <Text className="font-bold text-base leading-6 text-muted">•</Text>
          <Text className="flex-1 font-regular text-base leading-6 text-ink">{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function LegalPage({ doc, footer }: { doc: LegalDoc; footer?: ReactNode }) {
  // Opened straight from a web link there is no history to go back to.
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Screen tone="paper" width="form" footer={footer}>
      <TopBar onBack={back} title={APP_NAME} />
      <View className="mt-2 gap-6 pb-4">
        <View className="gap-2">
          <Text accessibilityRole="header" className="font-bold text-title text-ink">
            {doc.title}
          </Text>
          <Text className="font-regular text-sm text-muted">Last updated {LEGAL_UPDATED}</Text>
          <Text className="font-regular text-base leading-6 text-ink">{doc.intro}</Text>
        </View>
        {doc.sections.map((section) => (
          <Card key={section.heading} className="gap-3">
            <Text accessibilityRole="header" className="font-bold text-lg text-ink">
              {section.heading}
            </Text>
            {section.body.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </Card>
        ))}
        <View className="flex-row flex-wrap justify-center gap-x-5 gap-y-2">
          {OTHER_PAGES.filter((p) => p.label !== doc.title).map((p) => (
            <LinkButton key={p.label} label={p.label} tone="muted" onPress={() => router.push(p.href)} />
          ))}
        </View>
      </View>
    </Screen>
  );
}
