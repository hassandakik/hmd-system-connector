// Offline synthetic review only. No ERP execution or grant is returned.
import {readFileSync} from "node:fs";

const conditions = {
  "voucher-approval":"pending periodOpen baseBalanced nativeBalanced linksVerified chainVerified",
  "voucher-void":"draft unposted unsettled unreconciled noAllocations noChildJournals unmanaged",
  "pos-void":"draft unpaid unposted sameOpenShift noTender noReceipt noStockIssue reservationsOwned",
  "container-approval":"submitted supplierVerified freightVerified weightsVerified linesVerified exceptionsResolved",
  "container-void":"unreceived noLinkedTrades noPostedCharges noGoodsMovements noReceipts",
  "transit-delete":"singleManualRow notShared noAccountingLinks noShipments noDownstreamUse",
  "transporter-create":"existingCarrier existingAccount dated uniqueReference annotationOnly noMonetaryFields",
  "transporter-delete":"ownedAnnotation noLedgerEntry noFreightCharge notGenerated",
  "payroll-approval":"pending employeesFixed attendanceFixed deductionsFixed currencyFixed periodFixed noDuplicates netVerified",
  "factory-finalize":"fullyReceived quantitiesReconciled discrepanciesResolved costsPosted noPendingAllocations",
  "product-delete":"variantsChecked noMovements noSales noReceipts noListings noReservations noOpenCounts noTransfers",
  "contract-delete":"draft neverStarted vacant noBilling noDeposits noPayments noTransfers noVouchers noSignedDocuments",
  "property-approval":"pending unitVerified tenantVerified leaseVerified allocationsVerified guaranteeSplitVerified accountVerified fxVerified noLinkedTransfers",
  "property-void":"proposal unposted noLinkedVoucher noTransfers noGuaranteeMovement noRecognizedRent"
};
const register = readFileSync(new URL("../docs/BUSINESS_WORKFLOW_REVIEW.md",import.meta.url),"utf8")
  .split(/\r?\n/).filter(line=>line.endsWith("| Pending review |"))
  .map(line=>line.slice(2).split(" | "));
export function reviewDraft(id, evidence) {
  const rows=register.filter(row=>row[0]===id);
  if(rows.length!==1) throw new Error("Unknown or ambiguous review");
  const [,permission,design]=rows[0];
  if(!Object.hasOwn(conditions,design)) throw new Error("Missing workflow conditions");
  const required="actorVerified companyVerified pageAllowed actionAllowed recordAllowed locationAllowed fieldsAllowed revisionCurrent independentReviewer approvalBound approvalCurrent locksClear dependenciesChecked";
  const checks=(required+" "+conditions[design]).split(" ");
  if(id.endsWith(":delete")) checks.push("datedWithinDeletionWindow");
  if(id.endsWith(":approve")) checks.push("independentOfAuthor");
  const missing=checks.filter(key=>!Object.hasOwn(evidence,key)||evidence[key]!==true);
  return {id,permission,design,missing,executable:false};
}
