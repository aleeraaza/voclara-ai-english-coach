// The questions of a Reading or Listening test, in order: single questions as cards, and
// layout groups (lib/questionGroups.ts) with their shared list, summary, flow-chart, map or
// diagram drawn once. Answers are still one value per question id.
import Ionicons from "@expo/vector-icons/Ionicons";
import { Fragment } from "react";
import { Text, View } from "react-native";

import { PlanDrawing } from "@/components/PlanDrawing";
import { blocksOf, splitBlanks, type QuestionGroup } from "@/lib/questionGroups";
import type { Question, QuestionOption } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

import { GapInput, LetterChips, QuestionCard } from "./common";

type Props = {
  questions: Question[];
  groups?: QuestionGroup[];
  answers: Record<string, string>;
  onChange: (id: string, value: string) => void;
  /** Where each question sits (for the question jumper); a group reports all its questions. */
  onPlaced?: (ids: string[], y: number) => void;
};

export function QuestionList({ questions, groups, answers, onChange, onPlaced }: Props) {
  return (
    <>
      {blocksOf(questions, groups).map((b) => (
        <View
          key={b.kind === "one" ? b.q.id : b.group.id}
          onLayout={(e) => onPlaced?.(b.kind === "one" ? [b.q.id] : b.qs.map((q) => q.id), e.nativeEvent.layout.y)}
        >
          {b.kind === "one" ? (
            <QuestionCard q={b.q} value={answers[b.q.id] ?? ""} onChange={(v) => onChange(b.q.id, v)} />
          ) : (
            <GroupCard group={b.group} qs={b.qs} answers={answers} onChange={onChange} />
          )}
        </View>
      ))}
    </>
  );
}

const range = (qs: Question[]) => (qs.length > 1 ? `Questions ${qs[0].number}–${qs[qs.length - 1].number}` : `Question ${qs[0]?.number}`);

function GroupCard({ group, qs, answers, onChange }: { group: QuestionGroup; qs: Question[]; answers: Record<string, string>; onChange: (id: string, v: string) => void }) {
  const keys = (q: Question) => (q.options ?? group.options ?? []).map((o) => o.key);
  const item = (q: Question, showPrompt = true) => (
    <View key={q.id} className="gap-2">
      <View className="flex-row items-start gap-2.5">
        <Text className="pt-px font-bold text-base text-muted">{q.number}.</Text>
        {showPrompt ? <Text className="flex-1 font-semibold text-base leading-6 text-ink">{q.prompt}</Text> : null}
      </View>
      <LetterChips q={q} keys={keys(q)} value={answers[q.id] ?? ""} onChange={(v) => onChange(q.id, v)} />
    </View>
  );

  return (
    <View className="gap-4 pb-6">
      <View className="gap-1">
        <Text className="font-bold text-sm uppercase tracking-wide text-muted">{range(qs)}</Text>
        <Text className="font-semibold text-base leading-6 text-ink">{group.instructions}</Text>
        {group.title ? <Text className="font-bold text-base text-ink">{group.title}</Text> : null}
      </View>

      {group.layout === "matching" ? (
        <>
          <OptionsBox options={group.options ?? []} />
          {qs.map((q) => item(q))}
        </>
      ) : null}

      {group.layout === "wordbox" ? (
        <>
          <Summary text={group.text ?? ""} qs={qs} group={group} answers={answers} />
          <OptionsBox options={group.options ?? []} columns />
          {qs.map((q) => item(q, false))}
        </>
      ) : null}

      {group.layout === "plan" && group.plan ? (
        <>
          <PlanDrawing plan={group.plan} label={group.title ?? group.instructions} />
          {qs.map((q) => item(q))}
        </>
      ) : null}

      {group.layout === "diagram" && group.plan ? (
        <>
          <PlanDrawing plan={group.plan} label={group.title ?? group.instructions} />
          {qs.map((q) => (
            <View key={q.id} className="gap-2">
              <View className="flex-row items-start gap-2.5">
                <Text className="pt-px font-bold text-base text-muted">{q.number}.</Text>
                <Text className="flex-1 font-semibold text-base leading-6 text-ink">{q.prompt}</Text>
              </View>
              <GapInput q={q} value={answers[q.id] ?? ""} onChange={(v) => onChange(q.id, v)} />
            </View>
          ))}
        </>
      ) : null}

      {group.layout === "flowchart" ? <Flowchart steps={group.steps ?? []} qs={qs} answers={answers} onChange={onChange} /> : null}
    </View>
  );
}

function OptionsBox({ options, columns }: { options: QuestionOption[]; columns?: boolean }) {
  return (
    <View className={columns ? "flex-row flex-wrap gap-x-5 gap-y-2 rounded-option bg-field p-4" : "gap-2 rounded-option bg-field p-4"}>
      {options.map((o) => (
        <View key={o.key} className={columns ? "flex-row items-center gap-2" : "flex-row items-start gap-3"}>
          <Text className="w-5 font-bold text-[15px] text-brand-text">{o.key}</Text>
          <Text className={columns ? "font-regular text-[15px] text-ink" : "flex-1 font-regular text-[15px] leading-6 text-ink"}>{o.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** The summary, with each blank showing its number and the word chosen so far. */
function Summary({ text, qs, group, answers }: { text: string; qs: Question[]; group: QuestionGroup; answers: Record<string, string> }) {
  const pieces = splitBlanks(text);
  const word = (q?: Question) => group.options?.find((o) => o.key === answers[q?.id ?? ""])?.text;
  return (
    <Text className="font-regular text-[16px] leading-7 text-ink">
      {pieces.map((p, i) => (
        <Fragment key={`p${i}`}>
          {p}
          {i < pieces.length - 1 ? (
            <Text className="rounded bg-brand-soft font-semibold text-brand-text">
              {` (${qs[i]?.number}) ${word(qs[i]) ?? "________"} `}
            </Text>
          ) : null}
        </Fragment>
      ))}
    </Text>
  );
}

/** One box per step, joined by arrows; a step with a blank holds its answer box. */
function Flowchart({ steps, qs, answers, onChange }: { steps: string[]; qs: Question[]; answers: Record<string, string>; onChange: (id: string, v: string) => void }) {
  const { colors } = useAppTheme();
  // Each step's pieces and the questions for its blanks, worked out before drawing.
  const rows = steps.reduce<{ step: string; pieces: string[]; mine: Question[]; used: number }[]>((acc, step) => {
    const pieces = splitBlanks(step);
    const start = acc.length ? acc[acc.length - 1].used : 0;
    return [...acc, { step, pieces, mine: qs.slice(start, start + pieces.length - 1), used: start + pieces.length - 1 }];
  }, []);
  return (
    <View className="items-stretch">
      {rows.map(({ pieces, mine }, si) => {
        return (
          <Fragment key={`s${si}`}>
            {si > 0 ? (
              <View className="items-center py-1" importantForAccessibility="no">
                <Ionicons name="arrow-down" size={18} color={colors.muted} />
              </View>
            ) : null}
            <View className="gap-3 rounded-option border-2 border-line bg-card p-4">
              <Text className="font-regular text-[15px] leading-6 text-ink">
                {pieces.map((p, i) => (
                  <Fragment key={`p${i}`}>
                    {p}
                    {i < pieces.length - 1 ? <Text className="font-bold text-brand-text">{` (${mine[i]?.number}) ________ `}</Text> : null}
                  </Fragment>
                ))}
              </Text>
              {mine.map((q) => (
                <View key={q.id} className="flex-row items-start gap-2.5">
                  <Text className="pt-4 font-bold text-base text-muted">{q.number}.</Text>
                  <View className="flex-1">
                    <GapInput q={q} value={answers[q.id] ?? ""} onChange={(v) => onChange(q.id, v)} />
                  </View>
                </View>
              ))}
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}
