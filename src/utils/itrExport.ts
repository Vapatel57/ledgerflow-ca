import { EntityConfig } from '../types/accounting';
import { FixedAssetSummary } from './assetAndTaxEngine';
import { ItrLineItem, ItrScheduleBundle } from './itrEngine';

export type TaxSoftwareTarget = 'Winman' | 'CompuTax' | 'Genius' | 'Spectrum';

export const TAX_SOFTWARE_OPTIONS: {
  id: TaxSoftwareTarget;
  name: string;
  vendorNote: string;
}[] = [
  { id: 'Winman', name: 'Winman CA ERP / Saral', vendorNote: 'Standard Schedule BS/PL XML & JSON Bridge' },
  { id: 'CompuTax', name: 'CompuTax (CompuOffice)', vendorNote: 'ITR-3/5/6 Balance Sheet & P&L Schema Export' },
  { id: 'Genius', name: 'SAG Infotech Genius', vendorNote: 'Part A-BS / Part A-PL Import Interchange' },
  { id: 'Spectrum', name: 'Spectrum Tax Suite', vendorNote: 'Structured Schedule BP & Depreciation Bridge' },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildTaxSoftwareJson(
  target: TaxSoftwareTarget,
  config: EntityConfig,
  itr: ItrScheduleBundle,
  faSummary: FixedAssetSummary
): string {
  const payload = {
    Meta: {
      GeneratedBy: 'LedgerFlow CA',
      TargetSoftware: target,
      ReturnForm: itr.formType,
      AssessmentYear: itr.assessmentYear,
      FinancialYearEnd: config.currentFy,
      ExportedAt: new Date().toISOString(),
    },
    Assessee: {
      LegalName: config.clientName,
      Constitution: config.entityType,
      PANorCIN: config.panOrCin,
    },
    PartA_ManufacturingAccount: itr.manufacturingAccount.map((i) => ({
      SchemaCode: i.code,
      Description: i.label,
      CurrentYearINR: Number(i.cyAmount.toFixed(2)),
      PreviousYearINR: Number(i.pyAmount.toFixed(2)),
    })),
    PartA_TradingAccount: itr.tradingAccount.map((i) => ({
      SchemaCode: i.code,
      Description: i.label,
      CurrentYearINR: Number(i.cyAmount.toFixed(2)),
      PreviousYearINR: Number(i.pyAmount.toFixed(2)),
    })),
    PartA_ProfitAndLoss: itr.partAPnL.map((i) => ({
      SchemaCode: i.code,
      Description: i.label,
      CurrentYearINR: Number(i.cyAmount.toFixed(2)),
      PreviousYearINR: Number(i.pyAmount.toFixed(2)),
    })),
    PartA_BalanceSheet: {
      SourcesOfFunds: itr.partABS_Sources.map((i) => ({
        SchemaCode: i.code,
        Description: i.label,
        CurrentYearINR: Number(i.cyAmount.toFixed(2)),
        PreviousYearINR: Number(i.pyAmount.toFixed(2)),
      })),
      ApplicationOfFunds: itr.partABS_Application.map((i) => ({
        SchemaCode: i.code,
        Description: i.label,
        CurrentYearINR: Number(i.cyAmount.toFixed(2)),
        PreviousYearINR: Number(i.pyAmount.toFixed(2)),
      })),
    },
    ScheduleBP_ComputationOfBusinessIncome: itr.bookToTaxReconciliation,
    ScheduleDPM_IncomeTaxDepreciation: faSummary.rows.map((r) => ({
      AssetName: r.assetName || r.blockCategory,
      BlockCategory: r.blockCategory,
      IncomeTaxRatePercent: r.itRatePercent,
      OpeningWDV: Number((r.openingGrossBlock - r.openingAccumDep).toFixed(2)),
      AdditionsMoreThan180Days: Number(r.additionsGt180.toFixed(2)),
      AdditionsLessThan180Days: Number(r.additionsLt180.toFixed(2)),
      DisposalProceeds: Number(r.saleProceeds.toFixed(2)),
      IncomeTaxDepreciationAllowed: Number(r.itDepreciation.toFixed(2)),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

function renderXmlItems(tag: string, items: ItrLineItem[]): string {
  return items
    .map(
      (i) =>
        `    <${tag} code="${escapeXml(i.code)}" isTotal="${i.isTotal ? 'true' : 'false'}">\n` +
        `      <Description>${escapeXml(i.label)}</Description>\n` +
        `      <CurrentYearINR>${i.cyAmount.toFixed(2)}</CurrentYearINR>\n` +
        `      <PreviousYearINR>${i.pyAmount.toFixed(2)}</PreviousYearINR>\n` +
        `    </${tag}>`
    )
    .join('\n');
}

export function buildTaxSoftwareXml(
  target: TaxSoftwareTarget,
  config: EntityConfig,
  itr: ItrScheduleBundle,
  faSummary: FixedAssetSummary
): string {
  const btr = itr.bookToTaxReconciliation;
  const depBlocksXml = faSummary.rows
    .map(
      (r) =>
        `    <AssetBlock>\n` +
        `      <AssetName>${escapeXml(r.assetName || r.blockCategory)}</AssetName>\n` +
        `      <Category>${escapeXml(r.blockCategory)}</Category>\n` +
        `      <ITRatePercent>${r.itRatePercent.toFixed(2)}</ITRatePercent>\n` +
        `      <AdditionsGt180Days>${r.additionsGt180.toFixed(2)}</AdditionsGt180Days>\n` +
        `      <AdditionsLt180Days>${r.additionsLt180.toFixed(2)}</AdditionsLt180Days>\n` +
        `      <ITDepreciation>${r.itDepreciation.toFixed(2)}</ITDepreciation>\n` +
        `    </AssetBlock>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ITRBridgeExport software="${escapeXml(target)}" form="${escapeXml(itr.formType)}" assessmentYear="${escapeXml(itr.assessmentYear)}">
  <Header>
    <GeneratedBy>LedgerFlow CA</GeneratedBy>
    <EntityName>${escapeXml(config.clientName)}</EntityName>
    <Constitution>${escapeXml(config.entityType)}</Constitution>
    <PANorCIN>${escapeXml(config.panOrCin)}</PANorCIN>
    <CurrentFY>${escapeXml(config.currentFy)}</CurrentFY>
    <ExportedAt>${new Date().toISOString()}</ExportedAt>
  </Header>
  <PartA_Manufacturing>
${renderXmlItems('Item', itr.manufacturingAccount)}
  </PartA_Manufacturing>
  <PartA_Trading>
${renderXmlItems('Item', itr.tradingAccount)}
  </PartA_Trading>
  <PartA_ProfitAndLoss>
${renderXmlItems('Item', itr.partAPnL)}
  </PartA_ProfitAndLoss>
  <PartA_BalanceSheet>
    <SourcesOfFunds>
${renderXmlItems('Item', itr.partABS_Sources)}
    </SourcesOfFunds>
    <ApplicationOfFunds>
${renderXmlItems('Item', itr.partABS_Application)}
    </ApplicationOfFunds>
  </PartA_BalanceSheet>
  <ScheduleBP>
    <AccountingPBT>${btr.accountingPbt.toFixed(2)}</AccountingPBT>
    <AddBackBookDepreciation>${btr.bookDepAddBack.toFixed(2)}</AddBackBookDepreciation>
    <AddBackDisallowances>${btr.disallowancesAddBack.toFixed(2)}</AddBackDisallowances>
    <LessITDepreciationSec32>${btr.itDepDeduction.toFixed(2)}</LessITDepreciationSec32>
    <TaxableBusinessIncome>${btr.taxableBusinessIncome.toFixed(2)}</TaxableBusinessIncome>
    <CurrentTaxProvision>${btr.currentTaxProvision.toFixed(2)}</CurrentTaxProvision>
    <DeferredTaxExpense>${btr.deferredTaxExpense.toFixed(2)}</DeferredTaxExpense>
  </ScheduleBP>
  <ScheduleDPM_ITDepreciation>
${depBlocksXml}
  </ScheduleDPM_ITDepreciation>
</ITRBridgeExport>
`;
}

export function downloadTaxSoftwareExport(
  target: TaxSoftwareTarget,
  format: 'xml' | 'json',
  config: EntityConfig,
  itr: ItrScheduleBundle,
  faSummary: FixedAssetSummary
): void {
  const content =
    format === 'xml'
      ? buildTaxSoftwareXml(target, config, itr, faSummary)
      : buildTaxSoftwareJson(target, config, itr, faSummary);

  const mime = format === 'xml' ? 'application/xml' : 'application/json';
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeClient =
    config.clientName.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') ||
    'Client';
  const safeAy = itr.assessmentYear.replace(/\s+/g, '').replace(/[^a-z0-9-]+/gi, '');
  a.href = url;
  a.download = `${safeClient}_${safeAy}_${itr.formType}_${target}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}
