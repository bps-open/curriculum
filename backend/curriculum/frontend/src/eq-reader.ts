import { base } from "./router";

export const eqCurriculum = "BPS-JOLLET";
export const eqPillar = "erzelmi-intelligencia";

export function eqReaderHref(internal: boolean, ref = "", fragment = "") {
  return (
    base(eqCurriculum, false) +
    (ref ? ref + "/" : `strand/${eqPillar}/`) +
    (internal ? "?scope=internal" : "") +
    (fragment ? `#${fragment}` : "")
  );
}

export function readerPillarName(code: string, id: string, name: string) {
  return code === eqCurriculum && id === eqPillar ? "Érzelmi nevelés" : name;
}
