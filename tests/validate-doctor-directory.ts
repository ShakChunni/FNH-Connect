import assert from "node:assert/strict";
import {
  applyDoctorRank,
  buildFormattedDoctorName,
  findSimilarDoctors,
  formatDoctorDisplayName,
  getDoctorRankOrder,
  parseDoctorNamePrefix,
  splitDoctorSearchPrefill,
} from "../src/lib/doctorRank";

let assertions = 0;
function check(actual: unknown, expected: unknown, message: string) {
  assert.deepEqual(actual, expected, message);
  assertions++;
}

// 1. Rank parsing & non-stacking application
check(
  parseDoctorNamePrefix("Associate Prof. Dr. Sufia Khatun"),
  { rankValue: "Associate Prof. Dr.", baseName: "Sufia Khatun" },
  "parses Associate Prof. Dr. prefix",
);
check(
  parseDoctorNamePrefix("Asst. Prof. Dr. Karim"),
  { rankValue: "Asst. Prof. Dr.", baseName: "Karim" },
  "parses Asst. Prof. Dr. prefix",
);
check(
  parseDoctorNamePrefix("Prof. Dr. Dr. Rahman"),
  { rankValue: "Prof. Dr.", baseName: "Rahman" },
  "strips accidentally stacked Dr. prefix",
);
check(
  applyDoctorRank("Associate Prof. Dr.", "Prof. Dr. Sufia"),
  "Associate Prof. Dr. Sufia",
  "replaces prior rank cleanly without stacking",
);
check(
  applyDoctorRank("Dr.", "Asst. Prof. Dr. Farhana"),
  "Dr. Farhana",
  "downgrades rank cleanly to Dr.",
);

// 2. Rank ordering (Asst. Prof. with dot must rank 3, never 1)
check(getDoctorRankOrder("Prof. Dr. A"), 1, "Professor order = 1");
check(getDoctorRankOrder("Associate Prof. Dr. B"), 2, "Associate Professor order = 2");
check(getDoctorRankOrder("Asst. Prof. Dr. C"), 3, "Assistant Professor (dotted) order = 3");
check(getDoctorRankOrder("Asst Prof Dr. C"), 3, "Assistant Professor (undotted) order = 3");
check(getDoctorRankOrder("Asst. Director Dr. D"), 4, "Assistant Director order = 4");
check(getDoctorRankOrder("Dr. E"), 5, "Doctor order = 5");

// 3. Name formatting & search prefill
check(
  buildFormattedDoctorName("Associate Prof. Dr.", "md. abdul", "karim"),
  {
    firstName: "Associate Prof. Dr. Md. Abdul",
    lastName: "Karim",
    fullName: "Associate Prof. Dr. Md. Abdul Karim",
  },
  "formats name parts consistently with rank prefix",
);
check(
  buildFormattedDoctorName("Dr.", "a.k.m. shamsul", "al-amin"),
  {
    firstName: "Dr. A.K.M. Shamsul",
    lastName: "Al-Amin",
    fullName: "Dr. A.K.M. Shamsul Al-Amin",
  },
  "preserves dotted initials and hyphenated casing",
);
check(
  splitDoctorSearchPrefill("assoc prof farhana akter"),
  {
    rank: "Associate Prof. Dr.",
    firstName: "Farhana",
    lastName: "Akter",
  },
  "prefills rank and split names from search text",
);
check(
  formatDoctorDisplayName("Prof. Dr. Sufia Khatun"),
  "Prof. Dr. Sufia Khatun",
  "display helper avoids double-prefixing existing rank",
);
check(
  formatDoctorDisplayName("Self"),
  "Self",
  "display helper preserves Self",
);

// 4. Smart duplicate & "Did you mean?" matching
const directory = [
  { id: 1, fullName: "Prof. Dr. Sufia Khatun", role: "Doctor", specialization: "Gynecology", isActive: true },
  { id: 2, fullName: "Associate Prof. Dr. Md. Abdul Karim", role: "Doctor", specialization: "Medicine", isActive: true },
  { id: 3, fullName: "Dr. Farzana Yasmin", role: "Doctor", specialization: "Surgery", isActive: true },
  { id: 4, fullName: "Dr. Mahbubur Rahman", role: "Doctor", specialization: "Cardiology", isActive: false },
  { id: 5, fullName: "Self", role: "Self", specialization: null, isActive: true },
];

const exactDiffRank = findSimilarDoctors("Dr. Sufia Khatun", directory);
check(exactDiffRank[0]?.id, 1, "catches exact duplicate regardless of rank prefix");
check(exactDiffRank[0]?.matchType, "exact", "marks same core name as exact duplicate");

const exactNoMd = findSimilarDoctors("Dr. Abdul Karim", directory);
check(exactNoMd[0]?.id, 2, "catches same doctor missing Md. honorific");
check(exactNoMd[0]?.matchType, "exact", "marks missing honorific match as exact");

const phoneticTypo = findSimilarDoctors("Dr. Sofia Khatun", directory);
check(phoneticTypo[0]?.id, 1, "catches phonetic typo Sofia vs Sufia");
check(phoneticTypo[0]?.matchType, "similar", "marks phonetic typo as similar suggestion");

const transliterationTypo = findSimilarDoctors("Dr. Farjana Yasmin", directory);
check(transliterationTypo[0]?.id, 3, "catches transliteration Farjana vs Farzana");

const inactiveDup = findSimilarDoctors("Dr. Mahbubur Rahman", directory);
check(inactiveDup[0]?.id, 4, "catches inactive duplicate doctor");
check(inactiveDup[0]?.isActive, false, "preserves inactive flag for warning");

const distinctDoctor = findSimilarDoctors("Dr. Nusrat Jahan", directory);
check(distinctDoctor.length, 0, "does not falsely flag a genuinely new doctor");

console.log(`Doctor directory validation passed (${assertions} assertions).`);
