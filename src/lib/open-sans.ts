import { FontDisplay } from "expo-font";
import type { FontFaceDefinition, FontFamilyDefinition } from "expo-font";

/**
 * Family name used in styles. Weight tokens select the face.
 *
 * The SemiBold file's name table calls its family "Open Sans SemiBold".
 * Both files are registered here under "Open Sans" so 400 and 600 select
 * the cut instead of the name table.
 */
export const OPEN_SANS_FAMILY = "Open Sans";

/**
 * Static cuts. 400 is Regular. 600 is SemiBold.
 */
export const OPEN_SANS_FACES = [
  { file: "OpenSans-Regular.ttf", weight: 400 },
  { file: "OpenSans-SemiBold.ttf", weight: 600 },
] as const;

/**
 * One Open Sans face, with the file Metro can bundle.
 *
 * @param face - A cut from {@link OPEN_SANS_FACES}.
 * @returns The face expo-font loads.
 */
function openSansFace(
  face: (typeof OPEN_SANS_FACES)[number],
): FontFaceDefinition {
  switch (face.file) {
    case "OpenSans-Regular.ttf":
      return {
        path: require("../../assets/fonts/OpenSans-Regular.ttf") as number,
        weight: face.weight,
        display: FontDisplay.SWAP,
      };
    case "OpenSans-SemiBold.ttf":
      return {
        path: require("../../assets/fonts/OpenSans-SemiBold.ttf") as number,
        weight: face.weight,
        display: FontDisplay.SWAP,
      };
    default: {
      const unexpected: never = face;
      throw new Error(`Unknown Open Sans file: ${String(unexpected)}`);
    }
  }
}

/**
 * Both cuts, loaded together. A later load of this family adds no faces.
 */
export const OPEN_SANS: FontFamilyDefinition[] = [
  {
    fontFamily: OPEN_SANS_FAMILY,
    fontDefinitions: OPEN_SANS_FACES.map(openSansFace),
  },
];
