import { canCreateStudy } from "../studies/model/create-study";
import { useOwnBirthdate } from "../studies/queries";
import { GuideDemo } from "./guide-demo";
import { guideSteps } from "./model/guides";
import { useSeenGuidesState } from "./seen-guides";

/**
 * The introduction for a person's first signed-in visit.
 * It waits until age is known so a teen is not offered Create a study.
 * A failed age check uses the teen cards, which do not offer Create.
 */
export function ArrivalGuide() {
  const guides = useSeenGuidesState();
  const birthdate = useOwnBirthdate();

  if (!guides.shouldShow("arrival") || birthdate.isPending) {
    return null;
  }

  const canCreate = birthdate.isSuccess && canCreateStudy(birthdate.data);

  return (
    <GuideDemo
      onDone={() => {
        guides.dismiss("arrival");
      }}
      steps={guideSteps("arrival", { canCreateStudy: canCreate })}
    />
  );
}
