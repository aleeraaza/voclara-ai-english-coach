import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components';
import { FeedbackView, useFeedback } from '@/components/FeedbackView';

export default function SessionFeedback() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { fb, error, retry } = useFeedback(id ?? null);
  return (
    <Screen wash>
      <FeedbackView fb={fb} error={error} onRetry={retry} />
    </Screen>
  );
}
