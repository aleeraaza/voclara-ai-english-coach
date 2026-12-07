// Public account-deletion page: the "Delete account URL" Google Play asks for, so people can
// request deletion without the app. Signed-in visitors can go straight to the in-app flow.
import * as Linking from "expo-linking";
import { router } from "expo-router";

import { LegalPage } from "@/components/LegalPage";
import { Button } from "@/components/ui";
import { DELETE_DATA, SUPPORT_EMAIL } from "@/lib/legal";
import { useAuthStore } from "@/store/useAuthStore";

export default function DeleteData() {
  const signedIn = useAuthStore((s) => !!s.session);
  const footer = signedIn ? (
    <Button variant="danger" icon="trash-outline" label="Delete my account now" onPress={() => router.push("/delete-account")} />
  ) : (
    <Button
      variant="outline"
      icon="mail-outline"
      label="Email a deletion request"
      onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Delete my account")}`)}
    />
  );
  return <LegalPage doc={DELETE_DATA} footer={footer} />;
}
