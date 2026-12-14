import { FontDisplay } from "expo-font";
import type { FontFaceDefinition, FontFamilyDefinition } from "expo-font";

/**
 * Family name used in styles. Weight tokens select the face.
 *
 * Both files are registered under one family so 400 and 600 select the cut
 * instead of each file's name table.
 */
export const MONTSERRAT_FAMILY = "Montserrat";

/**
 * Static cuts. 400 is Regular. 600 is SemiBold.
 */
export const MONTSERRAT_FACES = [
  { file: "Montserrat-Regular.ttf", weight: 400 },
  { file: "Montserrat-SemiBold.ttf", weight: 600 },
] as const;

/**
 * One Montserrat face, with the file Metro can bundle.
 *
 * @param face - A cut from {@link MONTSERRAT_FACES}.
 * @returns The face expo-font loads.
 */
function montserratFace(
  face: (typeof MONTSERRAT_FACES)[number],
): FontFaceDefinition {
  switch (face.file) {
    case "Montserrat-Regular.ttf":
      return {
        path: require("../../assets/fonts/Montserrat-Regular.ttf") as number,
        weight: face.weight,
        display: FontDisplay.SWAP,
      };
    case "Montserrat-SemiBold.ttf":
      return {
        path: require("../../assets/fonts/Montserrat-SemiBold.ttf") as number,
        weight: face.weight,
        display: FontDisplay.SWAP,
      };
    default: {
      const unexpected: never = face;
      throw new Error(`Unknown Montserrat file: ${String(unexpected)}`);
    }
  }
}

/**
 * Both cuts, loaded together. A later load of this family adds no faces.
 */
export const MONTSERRAT: FontFamilyDefinition[] = [
  {
    fontFamily: MONTSERRAT_FAMILY,
    fontDefinitions: MONTSERRAT_FACES.map(montserratFace),
  },
];
