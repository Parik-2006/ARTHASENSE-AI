/** Only validated local plans are eligible. No network transport or free-tier assumptions. */
export interface AnswerProvider<I, O> {
  mode: "local";
  answer(input: I): O;
}
export function localProvider<I, O>(resolve: (input: I) => O, fallback: O): AnswerProvider<I, O> {
  return {
    mode: "local",
    answer(input) {
      try {
        return resolve(input) ?? fallback;
      } catch {
        return fallback;
      }
    },
  };
}
