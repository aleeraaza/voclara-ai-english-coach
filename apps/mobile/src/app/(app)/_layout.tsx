// Full-screen flows opened from the tabs: tests, reviews, band check, mock exam, paywall.
import { Stack } from "expo-router";

export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
