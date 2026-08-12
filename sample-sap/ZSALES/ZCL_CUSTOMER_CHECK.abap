*----------------------------------------------------------------------*
* Class ZCL_CUSTOMER_CHECK
* Customer Credit and Compliance Check
*
* Validates customer creditworthiness and compliance status.
* Cross-module: uses shared vendor risk patterns from procurement.
*----------------------------------------------------------------------*
CLASS zcl_customer_check DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    METHODS is_creditworthy
      IMPORTING iv_customer TYPE kunnr
      RETURNING VALUE(rv_worthy) TYPE abap_bool.

    METHODS get_credit_score
      IMPORTING iv_customer TYPE kunnr
      RETURNING VALUE(rv_score) TYPE i.

  PRIVATE SECTION.

    METHODS read_customer_score
      IMPORTING iv_customer TYPE kunnr
      RETURNING VALUE(rs_score) TYPE ztable_cust_score.

ENDCLASS.

CLASS zcl_customer_check IMPLEMENTATION.

  METHOD is_creditworthy.
    DATA(ls_score) = read_customer_score( iv_customer ).
    rv_worthy = COND #( WHEN ls_score-credit_score >= 60 THEN abap_true
                        ELSE abap_false ).
  ENDMETHOD.

  METHOD get_credit_score.
    DATA(ls_score) = read_customer_score( iv_customer ).
    rv_score = ls_score-credit_score.
  ENDMETHOD.

  METHOD read_customer_score.
    " Direct custom table read
    SELECT SINGLE * FROM ztable_cust_score
      INTO rs_score
      WHERE customer_id = iv_customer.

    IF sy-subrc <> 0.
      rs_score-customer_id = iv_customer.
      rs_score-credit_score = 50.
      rs_score-risk_status = 'UNKNOWN'.
    ENDIF.
  ENDMETHOD.

ENDCLASS.
