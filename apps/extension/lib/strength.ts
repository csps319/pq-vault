import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as common from "@zxcvbn-ts/language-common";
import * as en from "@zxcvbn-ts/language-en";

const zxcvbn = new ZxcvbnFactory({
  translations: en.translations,
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...en.dictionary },
});

export const MIN_LENGTH = 12; //Password Length
export const MIN_SCORE = 3; // Password Strength Score

export interface StrengthResult {
  score: number;
  warning: string | null;
  suggestions: string[];
  acceptable: boolean;
}

export function checkStrength(password: string): StrengthResult {
  const result = zxcvbn.check(password);
  return {
    score: result.score,
    warning: result.feedback.warning,
    suggestions: result.feedback.suggestions,
    acceptable: password.length >= MIN_LENGTH && result.score >= MIN_SCORE,
  };
}