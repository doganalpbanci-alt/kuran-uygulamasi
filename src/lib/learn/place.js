import { getEntry } from "../dataStore";

/** "Fil suresi, 1. ayet" */
export const placeName = (surah, verse) => `${getEntry(surah)?.name ?? surah} suresi, ${verse}. ayet`;
