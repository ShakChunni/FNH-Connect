import { strict as assert } from "node:assert";
import { resolveObjectURL } from "node:buffer";
import ExcelJS from "exceljs";
import { exportPathologyToCSV, exportPathologyToExcel } from "../src/app/(authenticated)/pathology/utils/exportToCSV";
import { exportInvestigationsToCSV, exportInvestigationsToExcel } from "../src/app/(authenticated)/infertility/utils/exportToCSV";
import { exportAdmissionsToExcel } from "../src/app/(authenticated)/general-admission/utils/exportToExcel";
import { exportDoctorChamberToExcel } from "../src/app/(authenticated)/doctor-chamber/utils/exportToExcel";
import { buildMedicineInventoryWorkbook } from "../src/app/(authenticated)/medicine-inventory/components/reports/exportMedicineInventoryToExcel";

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

    // Chronological oldest-first ordering check across all Excel exporters
    const olderPathology = { ...syntheticPathology, testNumber: "000010", testDate: "2026-11-25T10:00:00.000Z" };
    const newerPathology = { ...syntheticPathology, testNumber: "000015", testDate: "2026-11-30T10:00:00.000Z" };
    await exportPathologyToExcel([newerPathology, olderPathology], scope);
    const orderedPathBook = new ExcelJS.Workbook();
    await orderedPathBook.xlsx.load(await downloads.at(-1)!.blob.arrayBuffer());
    const orderedPathSheet = orderedPathBook.getWorksheet("Pathology")!;
    assert.equal(orderedPathSheet.getCell("A2").value, "000010", "Pathology Excel puts oldest date first");
    assert.equal(orderedPathSheet.getCell("A3").value, "000015", "Pathology Excel puts newest date last");

    const olderInv = { ...syntheticInvestigation, testNumber: "000005", testDate: "2026-11-20T09:00:00.000Z", createdAt: "2026-11-20T09:05:00.000Z" };
    const newerInv = { ...syntheticInvestigation, testNumber: "000009", testDate: "2026-11-29T09:00:00.000Z", createdAt: "2026-11-29T09:05:00.000Z" };
    await exportInvestigationsToExcel([newerInv, olderInv], {});
    const orderedInvBook = new ExcelJS.Workbook();
    await orderedInvBook.xlsx.load(await downloads.at(-1)!.blob.arrayBuffer());
    const orderedInvSheet = orderedInvBook.getWorksheet("HSI Investigations")!;
    assert.equal(orderedInvSheet.getCell("A2").value, "000005", "HSI Excel puts oldest date first");
    assert.equal(orderedInvSheet.getCell("A3").value, "000009", "HSI Excel puts newest date last");

    const prevCount = downloads.length;
    exportAdmissionsToExcel([
      { id: 2, admissionNumber: "ADM-NEW", dateAdmitted: "2026-11-30T08:00:00.000Z", patientFullName: "Newer", patientAge: 30, patientPhone: "", chiefComplaint: null, otType: null, ward: null, dateDischarged: null, anesthesiaFee: 0, grandTotal: 1000, admissionFee: 300, paidAmount: 300 } as never,
      { id: 1, admissionNumber: "ADM-OLD", dateAdmitted: "2026-11-20T08:00:00.000Z", patientFullName: "Older", patientAge: 28, patientPhone: "", chiefComplaint: "Lower abdominal pain\n=for 3 days", otType: "LUCS", ward: null, dateDischarged: null, anesthesiaFee: 0, grandTotal: 1000, admissionFee: 300, paidAmount: 900 } as never,
    ]);
    for (let i = 0; i < 40 && downloads.length === prevCount; i++) {
      await new Promise((r) => setTimeout(r, 25));
    }
    assert.equal(downloads.length, prevCount + 1, "Admissions Excel triggered download");
    const admBook = new ExcelJS.Workbook();
    await admBook.xlsx.load(await downloads.at(-1)!.blob.arrayBuffer());
    const admSheet = admBook.getWorksheet("Admissions")!;
    assert.equal(admSheet.getCell("A2").value, 1);
    assert.equal(admSheet.getCell("B2").value, "ADM-OLD", "Admissions Excel puts oldest date at SL 1");
    assert.equal(admSheet.getCell("A3").value, 2);
    assert.equal(admSheet.getCell("B3").value, "ADM-NEW", "Admissions Excel puts newest date last");
    assert.deepEqual(
      ["G1", "H1", "G2", "H2"].map((cell) => admSheet.getCell(cell).value),
      ["Chief Complaint", "Name of Operation", "Lower abdominal pain\n=for 3 days", "LUCS"],
      "Admissions Excel includes the chief complaint and the operation",
    );
    assert.ok(!admSheet.getCell("G3").value, "A missing complaint stays blank");
    assert.equal(admSheet.getCell("L2").value, 1000, "Total stays under Taka");
    assert.deepEqual(
      ["M1", "N1", "M2", "N2", "M3"].map((cell) => admSheet.getCell(cell).value),
      ["Admission Fee Paid", "Discharge", 300, 600, 300],
      "Admissions Excel splits the money collected into admission fee and discharge",
    );
    assert.ok(!admSheet.getCell("N3").value, "No discharge money stays blank");

    await exportDoctorChamberToExcel(
      [
        { id: 20, visitNumber: "DC-NEW", visitDate: "2026-11-30T10:00:00.000Z", patientFullName: "Newer", patientPhoneNumber: null, doctorName: "Dr. Sufia", fees: [], ultrasoundCharge: 0, ultrasoundName: "", tests: [], visitingCharge: 500, subtotal: 500, discountAmount: 0, totalAmount: 500 } as never,
        { id: 10, visitNumber: "DC-OLD", visitDate: "2026-11-21T10:00:00.000Z", patientFullName: "Older", patientPhoneNumber: null, doctorName: "Dr. Sufia", fees: [], ultrasoundCharge: 0, ultrasoundName: "", tests: [], visitingCharge: 500, subtotal: 500, discountAmount: 0, totalAmount: 500 } as never,
      ],
      "Nov 2026",
      "Admin",
    );
    const chamberBook = new ExcelJS.Workbook();
    await chamberBook.xlsx.load(await downloads.at(-1)!.blob.arrayBuffer());
    const chamberSheet = chamberBook.getWorksheet("Chamber Visits")!;
    assert.equal(chamberSheet.getCell("A5").value, 1);
    assert.equal(chamberSheet.getCell("B5").value, "DC-OLD", "Doctor chamber Excel puts oldest visit at #1");
    assert.equal(chamberSheet.getCell("A6").value, 2);
    assert.equal(chamberSheet.getCell("B6").value, "DC-NEW", "Doctor chamber Excel puts newest visit last");

    const medBook = buildMedicineInventoryWorkbook({
      target: "combined",
      generatedAt: "2026-12-01",
      periodLabel: "Nov 2026",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
      generatedBy: "Admin",
      report: {
        stats: { totalMedicines: 0, lowStockCount: 0, totalStockValue: 0, totalPurchasesCount: 2, totalPurchasesAmount: 200, totalSalesCount: 2, totalSalesAmount: 300 },
        availableMedicines: [],
        lowStockMedicines: [],
        purchases: [
          { id: 2, invoiceNumber: "INV-NEW", purchaseDate: "2026-11-28T00:00:00.000Z", company: { name: "Co" }, medicine: { genericName: "Med", group: { name: "Grp" } }, quantity: 10, remainingQty: 10, unitPrice: 10, vatTax: 0, discountAmount: 0, totalAmount: 100, expiryDate: null, batchNumber: null } as never,
          { id: 1, invoiceNumber: "INV-OLD", purchaseDate: "2026-11-10T00:00:00.000Z", company: { name: "Co" }, medicine: { genericName: "Med", group: { name: "Grp" } }, quantity: 10, remainingQty: 10, unitPrice: 10, vatTax: 0, discountAmount: 0, totalAmount: 100, expiryDate: null, batchNumber: null } as never,
        ],
        sales: [
          { id: 2, saleDate: "2026-11-29T00:00:00.000Z", patient: { fullName: "Newer Patient", phoneNumber: null }, admission: null, medicine: { genericName: "Med", group: { name: "Grp" } }, quantity: 1, unitPrice: 150, totalAmount: 150, purchase: { invoiceNumber: "INV-NEW", batchNumber: null, company: { name: "Co" } } } as never,
          { id: 1, saleDate: "2026-11-12T00:00:00.000Z", patient: { fullName: "Older Patient", phoneNumber: null }, admission: null, medicine: { genericName: "Med", group: { name: "Grp" } }, quantity: 1, unitPrice: 150, totalAmount: 150, purchase: { invoiceNumber: "INV-OLD", batchNumber: null, company: { name: "Co" } } } as never,
        ],
      } as never,
    });
    const purSheet = medBook.getWorksheet("Purchases")!;
    assert.equal(purSheet.getCell("B5").value, "INV-OLD", "Medicine Purchases Excel puts oldest date first");
    assert.equal(purSheet.getCell("B6").value, "INV-NEW", "Medicine Purchases Excel puts newest date last");
    const saleSheet = medBook.getWorksheet("Sales")!;
    assert.equal(saleSheet.getCell("B5").value, "Older Patient", "Medicine Sales Excel puts oldest date first");
    assert.equal(saleSheet.getCell("B6").value, "Newer Patient", "Medicine Sales Excel puts newest date last");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
  console.log("Clinical CSV and Excel download regression checks passed");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
