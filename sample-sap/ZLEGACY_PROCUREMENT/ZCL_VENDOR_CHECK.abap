*----------------------------------------------------------------------*
* Class ZCL_VENDOR_CHECK
* Vendor Validation and Risk Assessment
*
* Performs vendor validation including risk score lookup,
* blacklist checking, and compliance verification.
*
* Implements ZIF_VENDOR_RISK interface.
* Reads from ZTABLE_VENDOR_SCORE custom table.
*----------------------------------------------------------------------*
CLASS zcl_vendor_check DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    INTERFACES zif_vendor_risk.

    METHODS constructor
      IMPORTING
        iv_po_number TYPE ebeln.

    METHODS check_vendor_status
      RETURNING VALUE(rv_valid) TYPE abap_bool.

    METHODS get_risk_score
      RETURNING VALUE(rv_score) TYPE i.

    METHODS is_blacklisted
      IMPORTING iv_vendor_id TYPE lifnr
      RETURNING VALUE(rv_blocked) TYPE abap_bool.

  PROTECTED SECTION.

  PRIVATE SECTION.

    DATA: mv_po_number TYPE ebeln,
          mv_vendor_id TYPE lifnr.

    METHODS read_vendor_score
      IMPORTING iv_vendor_id TYPE lifnr
      RETURNING VALUE(rs_score) TYPE ztable_vendor_score.

ENDCLASS.

CLASS zcl_vendor_check IMPLEMENTATION.

  METHOD constructor.
    mv_po_number = iv_po_number.

    " Get vendor from PO — direct table read
    SELECT SINGLE lifnr FROM ekko
      INTO mv_vendor_id
      WHERE ebeln = mv_po_number.
  ENDMETHOD.

  METHOD check_vendor_status.
    DATA: ls_score TYPE ztable_vendor_score.

    " Read custom vendor scoring table
    ls_score = read_vendor_score( mv_vendor_id ).

    " Business rule: vendor is valid if score >= 50
    IF ls_score-overall_score >= 50 AND
       is_blacklisted( mv_vendor_id ) = abap_false.
      rv_valid = abap_true.
    ELSE.
      rv_valid = abap_false.
    ENDIF.
  ENDMETHOD.

  METHOD get_risk_score.
    DATA: ls_score TYPE ztable_vendor_score.
    ls_score = read_vendor_score( mv_vendor_id ).
    rv_score = 100 - ls_score-overall_score. " Invert: high score = low risk
  ENDMETHOD.

  METHOD is_blacklisted.
    " Hardcoded blacklist check — should use master data
    SELECT COUNT(*) FROM ztable_vendor_blacklist
      WHERE vendor_id = iv_vendor_id
        AND valid_to >= sy-datum.

    rv_blocked = COND #( WHEN sy-dbcnt > 0 THEN abap_true
                         ELSE abap_false ).
  ENDMETHOD.

  METHOD read_vendor_score.
    " Direct custom table access — not Released API
    SELECT SINGLE * FROM ztable_vendor_score
      INTO rs_score
      WHERE vendor_id = iv_vendor_id.

    IF sy-subrc <> 0.
      " Default score for unknown vendors
      rs_score-vendor_id = iv_vendor_id.
      rs_score-overall_score = 30. " Conservative default
      rs_score-risk_category = 'UNKNOWN'.
    ENDIF.
  ENDMETHOD.

  METHOD zif_vendor_risk~assess_risk.
    rv_risk_score = get_risk_score( ).
  ENDMETHOD.

ENDCLASS.
