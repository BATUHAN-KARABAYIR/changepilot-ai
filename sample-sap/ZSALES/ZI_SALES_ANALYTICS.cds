@AbapCatalog.sqlViewName: 'ZISALESANA'
@AbapCatalog.compiler.compareFilter: true
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Sales Analytics - Interface View'

@Analytics.dataCategory: #CUBE
@VDM.viewType: #BASIC

define view ZI_SALES_ANALYTICS
  as select from vbak as SalesHeader

  left outer join vbap as SalesItem
    on SalesHeader.vbeln = SalesItem.vbeln

  association [0..1] to ZI_VENDOR_RISK as _VendorRisk
    on $projection.Supplier = _VendorRisk.VendorId

{
  key SalesHeader.vbeln       as SalesOrder,
      SalesHeader.erdat       as CreationDate,
      SalesHeader.kunnr       as Customer,
      SalesHeader.vkorg       as SalesOrganization,

      SalesItem.matnr         as Material,

      @Semantics.amount.currencyCode: 'Currency'
      SalesItem.netwr         as NetValue,

      SalesHeader.waerk       as Currency,

      /* Cross-module: vendor risk from procurement */
      cast( '' as abap.char(10) ) as Supplier,

      _VendorRisk
}
