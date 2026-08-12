@AbapCatalog.sqlViewName: 'ZIPURCHORD'
@AbapCatalog.compiler.compareFilter: true
@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Purchase Order - Interface View'

@Analytics.dataCategory: #FACT
@VDM.viewType: #BASIC

define view ZI_PURCHASE_ORDER
  as select from ekko as POHeader

  association [0..*] to ekpo as _Items
    on $projection.PurchaseOrder = _Items.ebeln

  association [0..1] to ZI_VENDOR_RISK as _VendorRisk
    on $projection.Supplier = _VendorRisk.VendorId

  association [0..1] to I_CompanyCode as _CompanyCode
    on $projection.CompanyCode = _CompanyCode.CompanyCode

{
      @ObjectModel.text.element: ['PurchaseOrderDescription']
  key POHeader.ebeln            as PurchaseOrder,

      POHeader.bukrs            as CompanyCode,
      POHeader.bsart            as PurchaseOrderType,
      POHeader.lifnr            as Supplier,
      POHeader.ekorg            as PurchasingOrganization,
      POHeader.ekgrp            as PurchasingGroup,
      POHeader.waers            as Currency,
      POHeader.aedat            as CreationDate,
      POHeader.ernam            as CreatedBy,

      @Semantics.text: true
      POHeader.bstyp            as PurchaseOrderDescription,

      /* Associations */
      _Items,
      _VendorRisk,
      _CompanyCode
}
