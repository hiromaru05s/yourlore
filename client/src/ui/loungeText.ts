import { getLang } from "../i18n";
export const loungeText = (ja: string, en: string, ko: string): string => getLang()==='ja'?ja:getLang()==='ko'?ko:en;

export const simulatedResultsNote = () =>
  loungeText('テスト対戦を含みます', 'Includes simulated matches', '테스트 대전 포함');
