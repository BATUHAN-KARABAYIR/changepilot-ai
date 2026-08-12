@AbapCatalog.sqlViewName: 'ZCPROCANA'
@AbapCatalog.compiler.compareFilter: true
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Procurement Analytics - Composite View'

@Analytics.dataCategory: #CUBE
@VDM.viewType: #COMPOSITE

define view ZC_PROCUREMENT_ANALYTICS
  as select from ZI_PURCHASE_ORDER as PO

  association [0..1] to ZI_VENDOR_RISK as _VendorRisk
    on $projection.Supplier = _VendorRisk.VendorId

{
  key PO.PurchaseOrder,
      PO.CompanyCode,
      PO.Supplier,
      PO.PurchasingOrganization,
      PO.CreationDate,

      @DefaultAggregation: #SUM
      @Semantics.amount.currencyCode: 'Currency'
      cast( 0 as abap.dec(15,2) ) as TotalAmount,

      PO.Currency,

      _VendorRisk.RiskLevel     as VendorRiskLevel,
      _VendorRisk.OverallScore  as VendorScore,

      /* Associations */
      _VendorRisk
}
