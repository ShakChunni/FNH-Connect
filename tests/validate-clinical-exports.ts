import { strict as assert } from "node:assert";
import { resolveObjectURL } from "node:buffer";
import ExcelJS from "exceljs";
import { exportPathologyToCSV, exportPathologyToExcel } from "../src/app/(authenticated)/pathology/utils/exportToCSV";
import { exportInvestigationsToCSV, exportInvestigationsToExcel } from "../src/app/(authenticated)/infertility/utils/exportToCSV";

const syntheticPathology = {
  testNumber: "000012",
  testDate: "2026-11-28T18:15:00.000Z",
  patientFullName: '  =1+1, "Synthetic"',
  mobileNumber: "+8801700000000",
  testCategory: "Synthetic panel",
  isCompleted: false,
  orderedBy: null,
  testCharge: 340.75,
  discountAmount: 20,
  grandTotal: 320.75,
  paidAmount: 300,
  dueAmount: 20.75,
};

const syntheticInvestigation = {
  ...syntheticPathology,
  patientFullName: "Synthetic patient",
  mobileNumber: "01700000000",
  subjectName: "Synthetic partner",
  subjectLabel: "Partner",
  caseNumber: "000018",
  selectedTests: ['Test with "quotes", and comma', "Second test"],
  createdAt: "2026-11-28T18:15:25.000Z",
};

async function main() {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  const downloads: { fileName: string; blob: NonNullable<ReturnType<typeof resolveObjectURL>> }[] = [];
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      body: { appendChild: () => {} },
      createElement: () => ({
        href: "",
        download: "",
        click() {
          const blob = resolveObjectURL(this.href);
          assert.ok(blob, "the download URL points to a generated file");
          downloads.push({ fileName: this.download, blob });
        },
        remove() {},
      }),
    },
  });

  try {
    const scope = {
      startDate: "2026-11-28T18:00:00.000Z",
      endDate: "2026-11-29T18:00:00.000Z",
      status: "Pending",
      search: "synthetic filter",
      hasDue: true,
    };
    exportPathologyToCSV([syntheticPathology]);
    exportInvestigationsToCSV([syntheticInvestigation]);
    await exportPathologyToExcel([syntheticPathology], scope);
    await exportInvestigationsToExcel([syntheticInvestigation], {});
    assert.equal(downloads.length, 4);

    assert.match(downloads[0].fileName, /^pathology-export-.*\.csv$/);
    const pathologyCSV = await downloads[0].blob.text();
    assert.ok(pathologyCSV.includes(`"'  =1+1, ""Synthetic"""`), "formula-like names are escaped as text");
    assert.ok(pathologyCSV.includes(`"'+8801700000000"`), "international phone numbers cannot be evaluated as formulas");
    assert.match(downloads[1].fileName, /^infertility_investigations_.*\.csv$/);
    const investigationsCSV = await downloads[1].blob.text();
    assert.ok(investigationsCSV.includes(`"Test with ""quotes"", and comma; Second test"`));

    assert.match(downloads[2].fileName, /^pathology-export-.*\.xlsx$/);
    const pathologyBook = new ExcelJS.Workbook();
    await pathologyBook.xlsx.load(await downloads[2].blob.arrayBuffer());
    const pathology = pathologyBook.getWorksheet("Pathology")!;
    assert.equal(pathology.getCell("A2").value, "000012");
    assert.deepEqual(pathology.getCell("B2").value, new Date("2026-11-29T00:00:00.000Z"));
    assert.equal(pathology.getCell("C2").value, syntheticPathology.patientFullName);
    assert.equal(pathology.getCell("C2").type, ExcelJS.ValueType.String);
    assert.equal(pathology.getCell("D2").value, syntheticPathology.mobileNumber);
    assert.equal(pathology.getCell("L2").value, 20.75);
    const metadata = pathologyBook.getWorksheet("Report details")!;
    assert.equal(metadata.getCell("B2").value, "29 Nov 2026");
    assert.equal(metadata.getCell("B3").value, 1);
    assert.equal(metadata.getCell("B5").value, "Applied");

    assert.match(downloads[3].fileName, /^infertility_investigations_.*\.xlsx$/);
    const investigationsBook = new ExcelJS.Workbook();
    await investigationsBook.xlsx.load(await downloads[3].blob.arrayBuffer());
    const investigations = investigationsBook.getWorksheet("HSI Investigations")!;
    assert.equal(investigations.getCell("D2").value, "Partner: Synthetic partner");
    assert.equal(investigations.getCell("E2").value, "01700000000");
    assert.equal(investigations.getCell("F2").value, "000018");
    assert.equal(investigations.getCell("H2").value, syntheticInvestigation.selectedTests.join("; "));
    assert.equal(investigations.getCell("N2").value, 20.75);
    assert.deepEqual(investigations.getCell("O2").value, new Date("2026-11-29T00:15:25.000Z"));
    assert.equal(investigationsBook.getWorksheet("Report details")!.getCell("B2").value, "All dates");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
  console.log("Clinical CSV and Excel download regression checks passed");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
