*----------------------------------------------------------------------*
* Interface ZIF_VENDOR_RISK
* Vendor Risk Assessment Interface
*
* Defines the contract for vendor risk assessment implementations.
* Implemented by: ZCL_PO_APPROVAL, ZCL_VENDOR_CHECK
*----------------------------------------------------------------------*
INTERFACE zif_vendor_risk
  PUBLIC.

  METHODS assess_risk
    RETURNING VALUE(rv_risk_score) TYPE i.

  METHODS get_risk_category
    RETURNING VALUE(rv_category) TYPE char20.

ENDINTERFACE.
