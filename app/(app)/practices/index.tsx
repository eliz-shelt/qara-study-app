import { useRouter, type Href } from "expo-router";

import {
  DISCIPLINES,
  disciplinePath,
  PRACTICES_MESSAGES,
} from "../../../src/features/practices/model/practices";
import { BoxGrid } from "../../../src/features/practices/box-grid";
import { PracticeBox } from "../../../src/features/practices/practice-box";
import { PracticesFrame } from "../../../src/features/practices/practices-frame";

/**
 * Practices home at `/practices`. One box per discipline. A discipline that
 * is not available yet shows "Coming soon" and cannot be opened.
 */
export default function PracticesScreen() {
  const router = useRouter();

  /** Opens one discipline's practices. */
  function onOpen(disciplineId: string): void {
    const href: unknown = disciplinePath(disciplineId);
    router.push(href as Href);
  }

  return (
    <PracticesFrame title="Practices" wide>
      <BoxGrid
        itemKey={(discipline) => discipline.id}
        items={DISCIPLINES}
        renderItem={(discipline) => (
          <PracticeBox
            caption={
              discipline.available ? undefined : PRACTICES_MESSAGES.comingSoon
            }
            fill
            onPress={
              discipline.available
                ? () => {
                    onOpen(discipline.id);
                  }
                : undefined
            }
            title={discipline.name}
          />
        )}
      />
    </PracticesFrame>
  );
}
