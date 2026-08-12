*----------------------------------------------------------------------*
* Class ZCL_PO_APPROVAL
* Purchase Order Approval Logic
*
* Main approval class for procurement. Contains business logic
* for validating and approving purchase orders based on
* vendor risk, price thresholds, and approval hierarchies.
*
* CRITICAL: High coupling — references ZCL_VENDOR_CHECK,
*           ZCL_PRICE_CHECK, ZFM_LEGACY_APPROVAL, ZTABLE_PO_CONFIG
*----------------------------------------------------------------------*
CLASS zcl_po_approval DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    INTERFACES zif_vendor_risk.

    TYPES: BEGIN OF ty_approval_result,
             po_number     TYPE ebeln,
             approved      TYPE abap_bool,
             risk_level    TYPE char10,
             approval_note TYPE string,
           END OF ty_approval_result.

    METHODS constructor
      IMPORTING
        iv_po_number TYPE ebeln.

    METHODS check_approval
      RETURNING VALUE(rs_result) TYPE ty_approval_result.

    METHODS get_approval_history
      RETURNING VALUE(rt_history) TYPE STANDARD TABLE OF string.

  PROTECTED SECTION.

  PRIVATE SECTION.

    DATA: mv_po_number   TYPE ebeln,
          mo_vendor_check TYPE REF TO zcl_vendor_check,
          mo_price_check  TYPE REF TO zcl_price_check.

    METHODS validate_vendor
      RETURNING VALUE(rv_valid) TYPE abap_bool.

    METHODS check_price_threshold
      IMPORTING iv_amount TYPE netpr
      RETURNING VALUE(rv_within) TYPE abap_bool.

    METHODS get_config
      RETURNING VALUE(rs_config) TYPE ztable_po_config.

    METHODS call_legacy_approval
      IMPORTING iv_po_number TYPE ebeln
      RETURNING VALUE(rv_approved) TYPE abap_bool.

ENDCLASS.

CLASS zcl_po_approval IMPLEMENTATION.

  METHOD constructor.
    mv_po_number = iv_po_number.
    " Direct instantiation — tight coupling
    CREATE OBJECT mo_vendor_check
      EXPORTING
        iv_po_number = mv_po_number.
    CREATE OBJECT mo_price_check.
  ENDMETHOD.

  METHOD check_approval.
    DATA: ls_config TYPE ztable_po_config,
          lv_vendor_ok TYPE abap_bool,
          lv_price_ok TYPE abap_bool.

    " Step 1: Read configuration directly from custom table
    SELECT SINGLE * FROM ztable_po_config
      INTO ls_config
      WHERE config_id = 'DEFAULT'.

    " Step 2: Validate vendor through coupled class
    lv_vendor_ok = validate_vendor( ).

    " Step 3: Check price threshold
    " NOTE: Hardcoded amount — should be configurable
    lv_price_ok = check_price_threshold( iv_amount = 50000 ).

    " Step 4: Call legacy function module for final approval
    IF lv_vendor_ok = abap_true AND lv_price_ok = abap_true.
      rs_result-approved = call_legacy_approval( iv_po_number = mv_po_number ).
    ELSE.
      rs_result-approved = abap_false.
      rs_result-risk_level = 'HIGH'.
      rs_result-approval_note = 'Vendor or price validation failed'.
    ENDIF.

    rs_result-po_number = mv_po_number.
  ENDMETHOD.

  METHOD validate_vendor.
    " Delegates to ZCL_VENDOR_CHECK — creates dependency
    rv_valid = mo_vendor_check->check_vendor_status( ).
  ENDMETHOD.

  METHOD check_price_threshold.
    " Delegates to ZCL_PRICE_CHECK
    rv_within = mo_price_check->is_within_threshold(
      iv_amount    = iv_amount
      iv_threshold = 100000  " Hardcoded threshold!
    ).
  ENDMETHOD.

  METHOD get_config.
    " Direct database read — not using Released API
    SELECT SINGLE * FROM ztable_po_config
      INTO rs_config
      WHERE config_id = 'DEFAULT'.
  ENDMETHOD.

  METHOD call_legacy_approval.
    " Direct call to legacy function module — RFC-enabled
    CALL FUNCTION 'ZFM_LEGACY_APPROVAL'
      EXPORTING
        iv_po_number = iv_po_number
      IMPORTING
        ev_approved  = rv_approved
      EXCEPTIONS
        not_found    = 1
        OTHERS       = 2.

    IF sy-subrc <> 0.
      rv_approved = abap_false.
    ENDIF.
  ENDMETHOD.

  METHOD get_approval_history.
    " Direct SELECT on custom table — not Clean Core compliant
    SELECT po_number timestamp approver action
      FROM ztable_approval_log
      INTO TABLE @DATA(lt_log)
      WHERE po_number = @mv_po_number
      ORDER BY timestamp DESCENDING.

    LOOP AT lt_log INTO DATA(ls_log).
      APPEND |{ ls_log-timestamp } - { ls_log-approver }: { ls_log-action }| TO rt_history.
    ENDLOOP.
  ENDMETHOD.

  METHOD zif_vendor_risk~assess_risk.
    " Interface method implementation
    DATA(lo_vendor) = mo_vendor_check.
    rv_risk_score = lo_vendor->get_risk_score( ).
  ENDMETHOD.

ENDCLASS.
