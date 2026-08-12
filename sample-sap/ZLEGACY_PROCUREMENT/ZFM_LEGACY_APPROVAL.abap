*----------------------------------------------------------------------*
* Function Module ZFM_LEGACY_APPROVAL
* Legacy RFC-Enabled Approval Function
*
* WARNING: This function module contains hardcoded business rules,
* direct database operations, and non-modular code.
* It is a prime candidate for modernization.
*----------------------------------------------------------------------*
FUNCTION zfm_legacy_approval.
*"----------------------------------------------------------------------
*"*"Local Interface:
*"  IMPORTING
*"     VALUE(IV_PO_NUMBER) TYPE  EBELN
*"  EXPORTING
*"     VALUE(EV_APPROVED) TYPE  ABAP_BOOL
*"     VALUE(EV_MESSAGE) TYPE  STRING
*"  EXCEPTIONS
*"     NOT_FOUND
*"     AUTHORIZATION_FAILED
*"----------------------------------------------------------------------

  DATA: ls_ekko TYPE ekko,
        lv_total TYPE netpr,
        lv_approver TYPE syuname.

  " Step 1: Read PO header — direct table access
  SELECT SINGLE * FROM ekko
    INTO ls_ekko
    WHERE ebeln = iv_po_number.

  IF sy-subrc <> 0.
    RAISE not_found.
  ENDIF.

  " Step 2: Calculate total — direct SQL aggregation
  SELECT SUM( netpr * menge ) FROM ekpo
    INTO lv_total
    WHERE ebeln = iv_po_number.

  " Step 3: Hardcoded approval rules
  " FINDING: Business logic should not be in function modules
  IF lv_total < 10000.
    " Auto-approve small orders
    ev_approved = abap_true.
    ev_message = 'Auto-approved: below threshold'.
  ELSEIF lv_total < 50000.
    " Check if requester has authority
    AUTHORITY-CHECK OBJECT 'M_BEST_WRK'
      ID 'ACTVT' FIELD '02'
      ID 'WERKS' FIELD ls_ekko-werks.

    IF sy-subrc = 0.
      ev_approved = abap_true.
      ev_message = 'Approved: within authority'.
    ELSE.
      RAISE authorization_failed.
    ENDIF.
  ELSE.
    " Large orders need manual approval
    " FINDING: Hardcoded logic, no workflow integration
    ev_approved = abap_false.
    ev_message = |Order { iv_po_number } requires manual approval. Total: { lv_total }|.
  ENDIF.

  " Step 4: Log the decision — direct INSERT
  " FINDING: Should use audit logging framework
  INSERT INTO ztable_approval_log VALUES
    @( VALUE #(
      po_number = iv_po_number
      timestamp = sy-datum && sy-uzeit
      approver  = sy-uname
      action    = COND #( WHEN ev_approved = abap_true
                          THEN 'APPROVED'
                          ELSE 'PENDING' )
      amount    = lv_total
    ) ).

  COMMIT WORK.

ENDFUNCTION.
