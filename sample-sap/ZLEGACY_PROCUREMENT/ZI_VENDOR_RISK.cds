@AbapCatalog.sqlViewName: 'ZIVNDRISK'
@AbapCatalog.compiler.compareFilter: true
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Vendor Risk Score - Interface View'

@Analytics.dataCategory: #DIMENSION

define view ZI_VENDOR_RISK
  as select from ztable_vendor_score as VendorScore

  association [0..1] to I_Supplier as _Supplier
    on $projection.VendorId = _Supplier.Supplier

{
      @ObjectModel.text.element: ['VendorName']
  key VendorScore.vendor_id     as VendorId,

      VendorScore.vendor_name   as VendorName,
      VendorScore.overall_score as OverallScore,
      VendorScore.risk_category as RiskCategory,

      @Semantics.amount.currencyCode: 'Currency'
      VendorScore.total_volume  as TotalVolume,

      VendorScore.currency      as Currency,
      VendorScore.last_audit    as LastAuditDate,
      VendorScore.country       as Country,

      /* Calculated risk level */
      case
        when VendorScore.overall_score >= 75 then 'LOW'
        when VendorScore.overall_score >= 50 then 'MEDIUM'
        when VendorScore.overall_score >= 25 then 'HIGH'
        else 'CRITICAL'
      end                       as RiskLevel,

      /* Association */
      _Supplier
}
